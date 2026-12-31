import { useMemo } from 'react';
import { useI18n } from '@/i18n/useI18n';
import type { FlowDiagramSpec } from '@/types';

interface PositionedNode {
  id: string;
  label: string;
  changed: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

function splitLabelLines(label: string, maxChars: number): string[] {
  const trimmed = label.trim();
  if (trimmed.length <= maxChars) return [trimmed];
  const spaceIdx = trimmed.lastIndexOf(' ', maxChars);
  if (spaceIdx > Math.floor(maxChars * 0.4)) {
    return [trimmed.slice(0, spaceIdx), trimmed.slice(spaceIdx + 1, spaceIdx + 1 + maxChars)];
  }
  return [trimmed.slice(0, maxChars), trimmed.slice(maxChars, maxChars * 2)];
}

export function PlainFlowDiagram({ diagram }: { diagram: FlowDiagramSpec }) {
  const { t } = useI18n();

  const layout = useMemo(() => {
    const nodes = diagram.nodes.slice(0, 6);
    const isHorizontal = diagram.direction === 'LR';
    const nodeW = isHorizontal ? 148 : 220;
    const nodeH = 52;
    const gapX = 48;
    const gapY = 44;
    const padX = 16;
    const padY = 16;

    const positioned: PositionedNode[] = [];
    const byId = new Map<string, PositionedNode>();

    if (isHorizontal) {
      const colsPerRow = nodes.length <= 4 ? nodes.length : Math.ceil(nodes.length / 2);
      nodes.forEach((node, idx) => {
        const row = Math.floor(idx / colsPerRow);
        const col = idx % colsPerRow;
        const x = padX + col * (nodeW + gapX);
        const y = padY + row * (nodeH + gapY);
        const p: PositionedNode = {
          id: node.id,
          label: node.label,
          changed: Boolean(node.changed),
          x,
          y,
          width: nodeW,
          height: nodeH,
        };
        positioned.push(p);
        byId.set(node.id, p);
      });
      const rows = Math.max(1, Math.ceil(nodes.length / colsPerRow));
      const width = padX * 2 + Math.max(1, colsPerRow) * nodeW + Math.max(0, colsPerRow - 1) * gapX;
      const height = padY * 2 + rows * nodeH + Math.max(0, rows - 1) * gapY;
      return { positioned, byId, width, height, isHorizontal };
    }

    nodes.forEach((node, idx) => {
      const x = padX;
      const y = padY + idx * (nodeH + gapY);
      const p: PositionedNode = {
        id: node.id,
        label: node.label,
        changed: Boolean(node.changed),
        x,
        y,
        width: nodeW,
        height: nodeH,
      };
      positioned.push(p);
      byId.set(node.id, p);
    });
    const width = padX * 2 + nodeW;
    const height =
      padY * 2 + Math.max(1, nodes.length) * nodeH + Math.max(0, nodes.length - 1) * gapY;
    return { positioned, byId, width, height, isHorizontal };
  }, [diagram.direction, diagram.nodes]);

  const hasChangedNode = layout.positioned.some((n) => n.changed);

  return (
    <div
      data-testid="plain-flow-diagram"
      className="mt-2.5 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3"
    >
      <svg
        role="img"
        aria-label={t('card.diagram.aria')}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        className="mx-auto block h-auto max-w-full"
        style={{ minWidth: Math.min(layout.width, 280), maxHeight: 320 }}
      >
        <defs>
          <marker
            id="sol-flow-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 1 1 L 9 5 L 1 9 z" fill="var(--text-muted)" />
          </marker>
        </defs>

        {diagram.edges.map((edge, idx) => {
          const from = layout.byId.get(edge.from);
          const to = layout.byId.get(edge.to);
          if (!from || !to) return null;

          let x1: number;
          let y1: number;
          let x2: number;
          let y2: number;

          if (layout.isHorizontal && from.y === to.y) {
            x1 = from.x + from.width;
            y1 = from.y + from.height / 2;
            x2 = to.x - 4;
            y2 = to.y + to.height / 2;
          } else {
            x1 = from.x + from.width / 2;
            y1 = from.y + from.height;
            x2 = to.x + to.width / 2;
            y2 = to.y - 4;
          }

          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;
          const pathD =
            x1 === x2 || y1 === y2
              ? `M ${x1} ${y1} L ${x2} ${y2}`
              : `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;

          return (
            <g key={`${edge.from}-${edge.to}-${idx}`}>
              <path
                d={pathD}
                fill="none"
                stroke="var(--text-muted)"
                strokeWidth="1.5"
                strokeOpacity="0.65"
                markerEnd="url(#sol-flow-arrow)"
              />
              {edge.label && (
                <g transform={`translate(${midX}, ${midY})`}>
                  <rect
                    x={-Math.min(edge.label.length * 4.5 + 8, 64)}
                    y={-9}
                    width={Math.min(edge.label.length * 9 + 16, 128)}
                    height={18}
                    rx={9}
                    fill="var(--bg-card)"
                    stroke="var(--border-subtle)"
                    strokeWidth="1"
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10"
                    fill="var(--text-secondary)"
                  >
                    {edge.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {layout.positioned.map((node) => {
          const lines = splitLabelLines(node.label, layout.isHorizontal ? 14 : 22);
          return (
            <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
              <rect
                width={node.width}
                height={node.height}
                rx={12}
                fill={
                  node.changed
                    ? 'color-mix(in srgb, var(--accent-primary) 16%, var(--bg-card))'
                    : 'var(--bg-card)'
                }
                stroke={node.changed ? 'var(--accent-primary)' : 'var(--border-card)'}
                strokeWidth={node.changed ? 1.8 : 1.2}
              />
              {lines.length === 1 ? (
                <text
                  x={node.width / 2}
                  y={node.height / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="11.5"
                  fontWeight={node.changed ? 600 : 500}
                  fill="var(--text-primary)"
                >
                  {lines[0]}
                </text>
              ) : (
                <>
                  <text
                    x={node.width / 2}
                    y={node.height / 2 - 7}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="11"
                    fontWeight={node.changed ? 600 : 500}
                    fill="var(--text-primary)"
                  >
                    {lines[0]}
                  </text>
                  <text
                    x={node.width / 2}
                    y={node.height / 2 + 8}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="11"
                    fontWeight={node.changed ? 600 : 500}
                    fill="var(--text-primary)"
                  >
                    {lines[1]}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>

      {hasChangedNode && (
        <div className="mt-2 flex items-center justify-end gap-1.5 text-[10px] text-[var(--text-muted)]">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          />
          <span>{t('card.diagram.changedLegend')}</span>
        </div>
      )}
    </div>
  );
}
