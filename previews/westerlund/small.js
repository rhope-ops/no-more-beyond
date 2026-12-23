// small(k, fn): what fn builds is too small to see from far away. Its detail code gets a quarter more (1 -> 1.25): the shader treats it the same, and the far levels of a fleet leave such triangles out (isSmall). So a hull gets no heavier there
export const SMALL = .25, isSmall = (w) => w % 1 === SMALL;
export const small = (k, fn) => { const Q = k.mat, a = Q.length; fn(k); for (let i = a + 3; i < Q.length; i += 4) if (Number.isInteger(Q[i])) Q[i] += SMALL; return k; };
