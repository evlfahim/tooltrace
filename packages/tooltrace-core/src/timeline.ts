import { CallRecord } from './schema';

export interface TimelineNode {
  record: CallRecord;
  children: TimelineNode[];
}

export interface FlatNode {
  node: TimelineNode;
  depth: number;
}

/**
 * Group flat CallRecords into a parent/child tree.
 * Records whose parentId is missing/unknown become roots.
 * Cycles are broken by refusing to add a node as a child of one of its own descendants.
 */
export function buildTimeline(records: CallRecord[]): TimelineNode[] {
  const byId = new Map<string, TimelineNode>();
  for (const r of records) byId.set(r.id, { record: r, children: [] });

  const isDescendant = (node: TimelineNode, ancestorId: string): boolean => {
    let cur: TimelineNode | undefined = node;
    const seen = new Set<string>();
    while (cur) {
      if (cur.record.id === ancestorId) return true;
      if (seen.has(cur.record.id)) return false;
      seen.add(cur.record.id);
      cur = cur.record.parentId ? byId.get(cur.record.parentId) : undefined;
    }
    return false;
  };

  const childOf = new Set<string>();
  for (const r of records) {
    const node = byId.get(r.id)!;
    const parent = r.parentId ? byId.get(r.parentId) : undefined;
    if (parent && parent.record.id !== r.id && !isDescendant(parent, r.id)) {
      parent.children.push(node);
      childOf.add(r.id);
    }
  }

  const roots = records
    .map((r) => byId.get(r.id)!)
    .filter((n) => !childOf.has(n.record.id));

  const sortRec = (n: TimelineNode) => {
    n.children.sort((a, b) => a.record.startedAt.localeCompare(b.record.startedAt));
    n.children.forEach(sortRec);
  };
  roots.sort((a, b) => a.record.startedAt.localeCompare(b.record.startedAt));
  roots.forEach(sortRec);
  return roots;
}

export function flattenTimeline(nodes: TimelineNode[]): FlatNode[] {
  const out: FlatNode[] = [];
  const walk = (n: TimelineNode, depth: number) => {
    out.push({ node: n, depth });
    n.children.forEach((c) => walk(c, depth + 1));
  };
  nodes.forEach((n) => walk(n, 0));
  return out;
}
