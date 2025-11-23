document.addEventListener("click", e => {
    const a = e.target.closest("a");
    if (!a) return;
  
    const url = a.getAttribute("href");
    if (!url.startsWith("/")) return;
  
    e.preventDefault();
    window.location.href = url;
  });
  