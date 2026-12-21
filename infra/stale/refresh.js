// Served in place of code files a deploy on Dec 21, 2026 deleted. A browser holding a page from before
// that deploy asks for them and got an error; this fetches the current page and shows it instead.
try {
  if (!sessionStorage.getItem("ff-refreshed")) {
    sessionStorage.setItem("ff-refreshed", "1");
    fetch(location.pathname, { cache: "reload" }).then(() => location.reload());
  }
} catch {}
