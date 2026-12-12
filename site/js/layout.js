// Hyprland's "dwindle" tiling as pure functions: a binary split tree → window rectangles.
// tree = { type: 'leaf', id } | { type: 'split', dir: 'h' | 'v', a, b }   (h = side by side)

const leaf = id => ({ type: 'leaf', id });

/** Split `targetId` (whose current rect is `targetRect`) to make room for `newId`, placed second. */
export function insert(tree, targetId, newId, targetRect) {
  if (!tree) return leaf(newId);
  if (tree.type === 'leaf') {
    if (tree.id !== targetId) return tree;
    const dir = targetRect.w >= targetRect.h ? 'h' : 'v';
    return { type: 'split', dir, a: tree, b: leaf(newId) };
  }
  return { ...tree, a: insert(tree.a, targetId, newId, targetRect), b: insert(tree.b, targetId, newId, targetRect) };
}

/** Remove `id`; its sibling takes the parent's place. */
export function remove(tree, id) {
  if (!tree || (tree.type === 'leaf' && tree.id === id)) return null;
  if (tree.type === 'leaf') return tree;
  const a = remove(tree.a, id);
  const b = remove(tree.b, id);
  if (!a) return b;
  if (!b) return a;
  return { ...tree, a, b };
}

export function rects(tree, area, gap, out = new Map()) {
  if (!tree) return out;
  if (tree.type === 'leaf') {
    out.set(tree.id, { ...area });
    return out;
  }
  if (tree.dir === 'h') {
    const w1 = Math.floor((area.w - gap) / 2);
    rects(tree.a, { ...area, w: w1 }, gap, out);
    rects(tree.b, { ...area, x: area.x + w1 + gap, w: area.w - w1 - gap }, gap, out);
  } else {
    const h1 = Math.floor((area.h - gap) / 2);
    rects(tree.a, { ...area, h: h1 }, gap, out);
    rects(tree.b, { ...area, y: area.y + h1 + gap, h: area.h - h1 - gap }, gap, out);
  }
  return out;
}

export function leaves(tree) {
  if (!tree) return [];
  return tree.type === 'leaf' ? [tree.id] : [...leaves(tree.a), ...leaves(tree.b)];
}
