// The only file of the hub that knows the form of the crew system (docs/tasks/westerlund-crew-4.md on claude/westerlund-crew). Pure
//   peopleOf(view.crew.people)       columns, one place for each person in all lists -> the persons of hub-data.js. bed: days until well
//   postsOf(posts of one ship)       { id: [key, day] } -> { id: key }
export const peopleOf = (c) => (c?.id || []).map((id, i) => ({ ...Object.fromEntries(Object.keys(c).map((k) => [k, c[k][i]])), out: c.bed?.[i] || 0 }));
export const postsOf = (posts) => Object.fromEntries(Object.entries(posts || {}).map(([id, p]) => [id, p[0]]));
