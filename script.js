const menuButton = document.querySelector(".menu-button");
const navLinks = document.querySelector(".nav-links");

menuButton?.addEventListener("click", () => {
  const open = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", String(!open));
  navLinks.classList.toggle("open", !open);
});

navLinks?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuButton?.setAttribute("aria-expanded", "false");
    navLinks.classList.remove("open");
  });
});

document.querySelectorAll(".copy-button").forEach((button) => {
  button.addEventListener("click", async () => {
    const value = button.dataset.copy;
    try {
      await navigator.clipboard.writeText(value);
      const original = button.innerHTML;
      if (button.classList.contains("copy-button") && button.closest(".server-address")) {
        button.innerHTML = "✓";
      } else {
        button.innerHTML = 'Copied <span>✓</span>';
      }
      setTimeout(() => { button.innerHTML = original; }, 1600);
    } catch {
      window.prompt("Copy the server address:", value);
    }
  });
});

document.getElementById("year").textContent = new Date().getFullYear();
