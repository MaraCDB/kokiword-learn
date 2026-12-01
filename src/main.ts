/** Marks the given element as the game root. */
export function mountApp(root: HTMLElement): void {
  root.classList.add('kw-app');
}

const appRoot = document.getElementById('app');
if (appRoot) {
  mountApp(appRoot);
}
