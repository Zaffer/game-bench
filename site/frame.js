// The site's pages inside a frame that can't be scrolled. A post on X shows a page in such a frame
// (the player card, tools/build.js): X turns the frame's own scrolling off, so the page stays at its
// top and the games below the first screen can't be reached. A frame's scrolling can be turned off
// from outside, but not that of a part inside the page: so in a frame the body is that part, as high
// as the frame, and the page moves inside it.
//
// This is a file, and not a script in the page: X is said to read a check for a frame in a page's
// own HTML as a page that refuses to be framed, and then shows no player. It is loaded in the head,
// before the page is drawn. Its style is not in style.css, since the plain page has no style.css.
if (window.top !== window) {
  const style = document.createElement('style');
  style.textContent = 'html { height: 100%; overflow: hidden; } body { position: fixed; inset: 0; overflow-y: auto; }';
  document.head.append(style);
}
