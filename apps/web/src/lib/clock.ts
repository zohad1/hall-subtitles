/** The time of the server. Many laptops in schools have a wrong clock. */
let offset = 0;
const { promise, resolve } = Promise.withResolvers<void>();

export function setClock(server: number) {
  offset = server - Date.now();
  resolve();
}

/** Done as soon as the server has told its time. */
export const isSet = promise;
export const now = () => Math.round(Date.now() + offset);
