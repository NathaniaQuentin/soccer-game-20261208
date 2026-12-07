// Tidebreak Cup — ui.js
// One clear job: the small text and menu helpers — clock formatting and the
// title-menu definitions the main loop navigates.

export function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TITLE_MENU = [
  { key: '1', label: 'Quick Match', sub: 'One 2-minute match vs the Kestrels' },
  { key: '2', label: 'Cup Run', sub: 'Quarter-final → Semi-final → The Final' },
  { key: '3', label: 'How to play', sub: 'Controls and the rules of the cup' },
];

export function nextMenuIndex(current, dir, count) {
  return (current + dir + count) % count;
}
