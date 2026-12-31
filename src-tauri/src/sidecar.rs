use crate::keychain::load_saved_runtime_secrets;
use crate::power::PowerGuardState;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::VecDeque;
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};

const MAX_RESTART_ATTEMPTS: u32 = 5;
const READINESS_TIMEOUT: Duration = Duration::from_secs(15);
const STDERR_RING_CAPACITY: usize = 40;
const HTTP_TIMEOUT: Duration = Duration::from_secs(3);

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DaemonConnection {
    pub base_url: String,
    pub ws_url: String,
    pub token: String,
    pub port: u16,
    pub pid: u32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ReadinessMessage {
    ready: bool,
    host: String,
    port: u16,
    #[allow(dead_code)]
    protocol_version: Option<String>,
    pid: Option<u32>,
}

struct InnerSidecar {
    child: Option<Child>,
    connection: Option<DaemonConnection>,
    last_error: Option<String>,
    restart_attempts: u32,
    stderr_tail: Arc<Mutex<VecDeque<String>>>,
}

pub struct SidecarState {
    data_dir: PathBuf,
    inner: Arc<Mutex<InnerSidecar>>,
    shutting_down: Arc<AtomicBool>,
}

impl SidecarState {
    pub fn new(data_dir: PathBuf) -> Self {
        Self {
            data_dir,
            inner: Arc::new(Mutex::new(InnerSidecar {
                child: None,
                connection: None,
                last_error: None,
                restart_attempts: 0,
                stderr_tail: Arc::new(Mutex::new(VecDeque::with_capacity(STDERR_RING_CAPACITY))),
            })),
            shutting_down: Arc::new(AtomicBool::new(false)),
        }
    }

    pub fn data_dir(&self) -> &PathBuf {
        &self.data_dir
    }

    pub fn current_connection(&self) -> Result<DaemonConnection, String> {
        let guard = self
            .inner
            .lock()
            .map_err(|_| "Sidecar state mutex poisoned".to_string())?;
        if let Some(ref conn) = guard.connection {
            return Ok(conn.clone());
        }
        if let Some(ref err) = guard.last_error {
            return Err(err.clone());
        }
        Err("Blood sidecar daemon is not ready yet".to_string())
    }

    /// Starts the sidecar daemon and spawns a bounded-backoff supervisor thread.
    pub fn start(&self, app: AppHandle) -> Result<DaemonConnection, String> {
        let conn = self.spawn_once()?;
        self.inject_saved_keychain_secrets(&conn);

        let inner = Arc::clone(&self.inner);
        let shutting_down = Arc::clone(&self.shutting_down);
        let data_dir = self.data_dir.clone();

        std::thread::Builder::new()
            .name("sol-sidecar-supervisor".into())
            .spawn(move || {
                supervise_loop(app, inner, shutting_down, data_dir);
            })
            .map_err(|e| format!("Failed to spawn sidecar supervisor thread: {}", e))?;

        Ok(conn)
    }

    fn spawn_once(&self) -> Result<DaemonConnection, String> {
        let (child, conn, stderr_tail) = spawn_daemon_process(&self.data_dir)?;
        let mut guard = self
            .inner
            .lock()
            .map_err(|_| "Sidecar state mutex poisoned".to_string())?;
        guard.child = Some(child);
        guard.connection = Some(conn.clone());
        guard.last_error = None;
        guard.stderr_tail = stderr_tail;
        Ok(conn)
    }

    fn inject_saved_keychain_secrets(&self, conn: &DaemonConnection) {
        let (anthropic, openai) = load_saved_runtime_secrets();
        if anthropic.is_none() && openai.is_none() {
            return;
        }
        if let Err(err) = post_runtime_secrets(
            conn,
            anthropic.map(Some),
            openai.map(Some),
        ) {
            eprintln!("[sol-sidecar] warning: failed to inject saved Keychain secrets: {}", err);
        }
    }

    pub fn push_runtime_secrets(
        &self,
        anthropic: Option<Option<String>>,
        openai: Option<Option<String>>,
    ) -> Result<(), String> {
        let conn = self.current_connection()?;
        post_runtime_secrets(&conn, anthropic, openai)
    }

    pub fn record_startup_error(&self, err: String) {
        if let Ok(mut guard) = self.inner.lock() {
            guard.last_error = Some(err);
        }
    }

    pub fn shutdown(&self) {
        self.shutting_down.store(true, Ordering::SeqCst);
        let child_opt = self.inner.lock().ok().and_then(|mut g| g.child.take());
        if let Some(mut child) = child_opt {
            let pid = child.id();
            // Request graceful shutdown via SIGTERM so SQLite WAL flushes cleanly.
            let _ = Command::new("/bin/kill")
                .args(["-TERM", &pid.to_string()])
                .status();

            let deadline = Instant::now() + Duration::from_secs(2);
            loop {
                match child.try_wait() {
                    Ok(Some(_)) => return,
                    Ok(None) if Instant::now() < deadline => {
                        std::thread::sleep(Duration::from_millis(50));
                    }
                    _ => break,
                }
            }
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

fn supervise_loop(
    app: AppHandle,
    inner: Arc<Mutex<InnerSidecar>>,
    shutting_down: Arc<AtomicBool>,
    data_dir: PathBuf,
) {
    let backoffs = [1u64, 2, 4, 8, 15];

    loop {
        std::thread::sleep(Duration::from_millis(400));
        if shutting_down.load(Ordering::SeqCst) {
            break;
        }

        let exited_status = {
            let Ok(mut guard) = inner.lock() else { break };
            match guard.child.as_mut() {
                Some(child) => match child.try_wait() {
                    Ok(Some(status)) => {
                        guard.child = None;
                        guard.connection = None;
                        Some(format!("exit status {}", status))
                    }
                    Ok(None) => None,
                    Err(e) => {
                        guard.child = None;
                        guard.connection = None;
                        Some(format!("wait error: {}", e))
                    }
                },
                None => None,
            }
        };

        let Some(reason) = exited_status else {
            continue;
        };
        if shutting_down.load(Ordering::SeqCst) {
            break;
        }

        let attempt = {
            let Ok(mut guard) = inner.lock() else { break };
            guard.restart_attempts += 1;
            let tail = guard
                .stderr_tail
                .lock()
                .map(|q| q.iter().cloned().collect::<Vec<_>>().join(" | "))
                .unwrap_or_default();
            let msg = if tail.is_empty() {
                format!("Blood daemon exited unexpectedly ({})", reason)
            } else {
                format!("Blood daemon exited unexpectedly ({}): {}", reason, tail)
            };
            guard.last_error = Some(msg.clone());
            eprintln!("[sol-sidecar] {}", msg);
            guard.restart_attempts
        };

        if attempt > MAX_RESTART_ATTEMPTS {
            let final_err = format!(
                "Blood daemon exceeded max restart attempts ({}); stopping supervisor",
                MAX_RESTART_ATTEMPTS
            );
            eprintln!("[sol-sidecar] {}", final_err);
            if let Ok(mut guard) = inner.lock() {
                guard.last_error = Some(final_err.clone());
            }
            let _ = app.emit("daemon-error", final_err);
            break;
        }

        let delay = backoffs
            .get((attempt - 1) as usize)
            .copied()
            .unwrap_or(15);
        std::thread::sleep(Duration::from_secs(delay));
        if shutting_down.load(Ordering::SeqCst) {
            break;
        }

        match spawn_daemon_process(&data_dir) {
            Ok((child, conn, stderr_tail)) => {
                if let Ok(mut guard) = inner.lock() {
                    guard.child = Some(child);
                    guard.connection = Some(conn.clone());
                    guard.last_error = None;
                    guard.restart_attempts = 0;
                    guard.stderr_tail = stderr_tail;
                }
                let (anthropic, openai) = load_saved_runtime_secrets();
                if anthropic.is_some() || openai.is_some() {
                    let _ = post_runtime_secrets(
                        &conn,
                        anthropic.map(Some),
                        openai.map(Some),
                    );
                }
                if let Some(power) = app.try_state::<PowerGuardState>() {
                    if power.is_enabled() {
                        if let Err(err) = power.apply(true, Some(conn.pid)) {
                            eprintln!("[sol-sidecar] failed to re-attach caffeinate: {}", err);
                        }
                    }
                }
                let _ = app.emit("daemon-restarted", conn);
            }
            Err(err) => {
                eprintln!(
                    "[sol-sidecar] restart attempt {}/{} failed: {}",
                    attempt, MAX_RESTART_ATTEMPTS, err
                );
                if let Ok(mut guard) = inner.lock() {
                    guard.last_error = Some(err);
                }
            }
        }
    }
}

fn generate_hex_token_32() -> Result<String, String> {
    let mut buf = [0u8; 32];
    getrandom::getrandom(&mut buf)
        .map_err(|e| format!("Failed to generate CSPRNG bearer token: {}", e))?;
    let mut hex = String::with_capacity(64);
    for b in buf {
        hex.push_str(&format!("{:02x}", b));
    }
    Ok(hex)
}

fn locate_sidecar_binary() -> Result<PathBuf, String> {
    let mut checked = Vec::new();

    // 1. Standard Tauri bundled externalBin location: Contents/MacOS/sol-factory-daemon
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let bundled = dir.join("sol-factory-daemon");
            if bundled.is_file() {
                return Ok(bundled);
            }
            checked.push(bundled);

            let tripled = dir.join(format!("sol-factory-daemon-{}-apple-darwin", std::env::consts::ARCH));
            if tripled.is_file() {
                return Ok(tripled);
            }
            checked.push(tripled);
        }
    }

    // 2. Local workspace dev/debug locations (relative to crate manifest when run via cargo)
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let bin_name = format!(
        "sol-factory-daemon-{}-apple-darwin",
        std::env::consts::ARCH
    );
    let src_tauri_bin = manifest.join("binaries").join(&bin_name);
    if src_tauri_bin.is_file() {
        return Ok(src_tauri_bin);
    }
    checked.push(src_tauri_bin);

    let blood_target = manifest
        .parent()
        .unwrap_or(&manifest)
        .join("daemon-blood")
        .join("target")
        .join("sol-factory-daemon");
    if blood_target.is_file() {
        return Ok(blood_target);
    }
    checked.push(blood_target);

    let list = checked
        .iter()
        .map(|p| p.display().to_string())
        .collect::<Vec<_>>()
        .join(", ");
    Err(format!(
        "Could not find sol-factory-daemon sidecar binary. Checked: {}",
        list
    ))
}

fn spawn_daemon_process(
    data_dir: &PathBuf,
) -> Result<(Child, DaemonConnection, Arc<Mutex<VecDeque<String>>>), String> {
    fs::create_dir_all(data_dir)
        .map_err(|e| format!("Failed to create data dir {}: {}", data_dir.display(), e))?;

    let binary = locate_sidecar_binary()?;
    let token = generate_hex_token_32()?;

    let mut child = Command::new(&binary)
        .args([
            "--host",
            "127.0.0.1",
            "--port",
            "0",
            "--data-dir",
            &data_dir.display().to_string(),
            "--token-stdin",
        ])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to spawn sidecar {}: {}", binary.display(), e))?;

    // Send 32-byte hex token over stdin and close EOF immediately (never via CLI args or logs).
    {
        let mut stdin = child
            .stdin
            .take()
            .ok_or_else(|| "Failed to capture sidecar stdin pipe".to_string())?;
        stdin
            .write_all(format!("{}\n", token).as_bytes())
            .and_then(|_| stdin.flush())
            .map_err(|e| {
                let _ = child.kill();
                let _ = child.wait();
                format!("Failed to write bearer token to sidecar stdin: {}", e)
            })?;
    }

    let stderr_tail = Arc::new(Mutex::new(VecDeque::with_capacity(STDERR_RING_CAPACITY)));
    if let Some(stderr) = child.stderr.take() {
        let tail_clone = Arc::clone(&stderr_tail);
        std::thread::Builder::new()
            .name("sol-sidecar-stderr".into())
            .spawn(move || {
                let reader = BufReader::new(stderr);
                for line in reader.lines().map_while(Result::ok) {
                    if line.trim().is_empty() {
                        continue;
                    }
                    eprintln!("[daemon] {}", line);
                    if let Ok(mut q) = tail_clone.lock() {
                        if q.len() >= STDERR_RING_CAPACITY {
                            q.pop_front();
                        }
                        q.push_back(line);
                    }
                }
            })
            .ok();
    }

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "Failed to capture sidecar stdout pipe".to_string())?;
    let (tx, rx) = mpsc::channel::<Result<ReadinessMessage, String>>();

    std::thread::Builder::new()
        .name("sol-sidecar-stdout".into())
        .spawn(move || {
            let reader = BufReader::new(stdout);
            let mut ready_sent = false;
            for line in reader.lines() {
                let Ok(line) = line else { break };
                let trimmed = line.trim();
                if trimmed.is_empty() {
                    continue;
                }
                if !ready_sent {
                    if trimmed.starts_with('{') {
                        match serde_json::from_str::<ReadinessMessage>(trimmed) {
                            Ok(msg) if msg.ready => {
                                ready_sent = true;
                                let _ = tx.send(Ok(msg));
                            }
                            Ok(_) => {}
                            Err(e) => {
                                let _ = tx.send(Err(format!(
                                    "Invalid readiness JSON from sidecar '{}': {}",
                                    trimmed, e
                                )));
                                ready_sent = true;
                            }
                        }
                    } else {
                        eprintln!("[daemon:stdout] {}", trimmed);
                    }
                } else {
                    // Keep draining stdout so pipe buffer never stalls the daemon.
                    eprintln!("[daemon:stdout] {}", trimmed);
                }
            }
            if !ready_sent {
                let _ = tx.send(Err("Sidecar closed stdout before sending readiness JSON".to_string()));
            }
        })
        .map_err(|e| format!("Failed to spawn sidecar stdout reader: {}", e))?;

    let ready = match rx.recv_timeout(READINESS_TIMEOUT) {
        Ok(Ok(msg)) => msg,
        Ok(Err(err)) => {
            let tail = stderr_tail
                .lock()
                .map(|q| q.iter().cloned().collect::<Vec<_>>().join(" | "))
                .unwrap_or_default();
            let _ = child.kill();
            let _ = child.wait();
            return Err(if tail.is_empty() {
                err
            } else {
                format!("{} (stderr: {})", err, tail)
            });
        }
        Err(_) => {
            let tail = stderr_tail
                .lock()
                .map(|q| q.iter().cloned().collect::<Vec<_>>().join(" | "))
                .unwrap_or_default();
            let _ = child.kill();
            let _ = child.wait();
            return Err(format!(
                "Timed out after {:?} waiting for sidecar readiness JSON (stderr: {})",
                READINESS_TIMEOUT, tail
            ));
        }
    };

    let host = if ready.host.trim().is_empty() {
        "127.0.0.1".to_string()
    } else {
        ready.host.trim().to_string()
    };
    let pid = ready.pid.unwrap_or_else(|| child.id());
    let base_url = format!("http://{}:{}", host, ready.port);
    let ws_url = format!("ws://{}:{}/v1/ws?token={}", host, ready.port, token);

    let conn = DaemonConnection {
        base_url,
        ws_url,
        token,
        port: ready.port,
        pid,
    };

    Ok((child, conn, stderr_tail))
}

/// Sends in-memory runtime API keys to the loopback daemon over raw HTTP/1.1 without logging values.
pub fn post_runtime_secrets(
    conn: &DaemonConnection,
    anthropic: Option<Option<String>>,
    openai: Option<Option<String>>,
) -> Result<(), String> {
    let mut map = Map::new();
    if let Some(val) = anthropic {
        map.insert(
            "anthropicApiKey".to_string(),
            match val {
                Some(s) => Value::String(s),
                None => Value::Null,
            },
        );
    }
    if let Some(val) = openai {
        map.insert(
            "openaiApiKey".to_string(),
            match val {
                Some(s) => Value::String(s),
                None => Value::Null,
            },
        );
    }
    if map.is_empty() {
        return Ok(());
    }

    let body = serde_json::to_string(&Value::Object(map))
        .map_err(|e| format!("Failed to serialize runtime-secrets payload: {}", e))?;

    let addr: SocketAddr = format!("127.0.0.1:{}", conn.port)
        .parse()
        .map_err(|e| format!("Invalid daemon loopback address: {}", e))?;
    let mut stream = TcpStream::connect_timeout(&addr, HTTP_TIMEOUT)
        .map_err(|e| format!("Failed to connect to daemon {}: {}", addr, e))?;
    let _ = stream.set_read_timeout(Some(HTTP_TIMEOUT));
    let _ = stream.set_write_timeout(Some(HTTP_TIMEOUT));

    let req = format!(
        "POST /v1/settings/runtime-secrets HTTP/1.1\r\n\
         Host: 127.0.0.1:{port}\r\n\
         Authorization: Bearer {token}\r\n\
         Content-Type: application/json\r\n\
         Content-Length: {len}\r\n\
         Connection: close\r\n\
         \r\n\
         {body}",
        port = conn.port,
        token = conn.token,
        len = body.len(),
        body = body,
    );

    stream
        .write_all(req.as_bytes())
        .and_then(|_| stream.flush())
        .map_err(|e| format!("Failed to send runtime-secrets request: {}", e))?;

    let mut resp = String::new();
    stream
        .read_to_string(&mut resp)
        .map_err(|e| format!("Failed to read runtime-secrets response: {}", e))?;

    let status_line = resp.lines().next().unwrap_or("");
    let code: u16 = status_line
        .split_whitespace()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(0);

    if !(200..300).contains(&code) {
        return Err(format!(
            "Daemon rejected /v1/settings/runtime-secrets with HTTP {} ({})",
            code, status_line
        ));
    }

    Ok(())
}

pub fn resolve_data_dir() -> Result<PathBuf, String> {
    let home = std::env::var_os("HOME")
        .ok_or_else(|| "HOME environment variable is not set".to_string())?;
    Ok(PathBuf::from(home).join(".sol-factory"))
}

#[tauri::command]
pub fn get_daemon_connection(state: State<'_, SidecarState>) -> Result<DaemonConnection, String> {
    state.current_connection()
}
