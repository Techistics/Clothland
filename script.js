(() => {
  const frameCount = 235;
  const frameFolder = "./Bomber_jacket_exploded_view_anim_0e8dcc80_1080p1-ezgif-split";
  const canvas = document.getElementById("sequence");
  const ctx = canvas.getContext("2d", { alpha: false });
  const story = document.querySelector(".story");
  const progressBar = document.getElementById("progressBar");
  const beats = [...document.querySelectorAll(".beat")];
  const loader = document.getElementById("loader");
  const loaderProgress = document.getElementById("loaderProgress");
  const loaderPercent = document.getElementById("loaderPercent");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const frames = new Array(frameCount);
  let loadedCount = 0;
  let currentFrame = 0;
  let targetFrame = 0;
  let roundedFrame = -1;
  let storyDistance = 1;
  let canvasCssWidth = 0;
  let canvasCssHeight = 0;

  const frameUrl = (index) =>
    `${frameFolder}/ezgif-frame-${String(index).padStart(3, "0")}.jpg`;

  function loadFrame(index) {
    return new Promise((resolve) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = async () => {
        try {
          if (typeof image.decode === "function") await image.decode();
        } catch (_) {}
        frames[index - 1] = image;
        loadedCount++;
        const percent = Math.round((loadedCount / frameCount) * 100);
        loaderPercent.textContent = String(percent);
        loaderProgress.style.width = `${percent}%`;
        resolve(image);
      };
      image.onerror = () => resolve(null);
      image.src = frameUrl(index);
    });
  }

  async function loadInBatches(indices, batchSize) {
    for (let i = 0; i < indices.length; i += batchSize) {
      await Promise.all(indices.slice(i, i + batchSize).map(loadFrame));
    }
  }

  function updateCanvasSize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 900 ? 1.5 : 2);
    canvasCssWidth = rect.width;
    canvasCssHeight = rect.height;
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    storyDistance = Math.max(1, story.offsetHeight - window.innerHeight);
    roundedFrame = -1;
  }

  function drawFrame(index) {
    const image = frames[index];
    if (!image) return;
    const scale = Math.min(canvasCssWidth / image.naturalWidth, canvasCssHeight / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const x = (canvasCssWidth - width) / 2;
    const y = (canvasCssHeight - height) / 2;
    ctx.fillStyle = "#050505";
    ctx.fillRect(0, 0, canvasCssWidth, canvasCssHeight);
    ctx.drawImage(image, x, y, width, height);
  }

  function updateTarget() {
    const rectTop = story.getBoundingClientRect().top;
    const progress = Math.max(0, Math.min(1, -rectTop / storyDistance));
    targetFrame = Math.round(progress * (frameCount - 1));
    progressBar.style.height = `${progress * 100}%`;

    beats.forEach((beat) => {
      const [start, end] = beat.dataset.range.split(",").map(Number);
      const active = progress >= start && progress <= end;
      beat.classList.toggle("is-active", active);
    });
  }

  function animate() {
    if (!reduceMotion.matches) {
      currentFrame += (targetFrame - currentFrame) * 0.1;
    } else {
      currentFrame = targetFrame;
    }
    const nextFrame = Math.max(0, Math.min(frameCount - 1, Math.round(currentFrame)));
    if (nextFrame !== roundedFrame) {
      roundedFrame = nextFrame;
      drawFrame(nextFrame);
    }
    requestAnimationFrame(animate);
  }

  window.addEventListener("scroll", updateTarget, { passive: true });
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      updateCanvasSize();
      updateTarget();
    }, 80);
  }, { passive: true });

  (async () => {
    const first = Array.from({ length: 48 }, (_, i) => i + 1);
    const rest = Array.from({ length: frameCount - 48 }, (_, i) => i + 49);
    await loadInBatches(first, 8);
    await loadInBatches(rest, 12);
    updateCanvasSize();
    updateTarget();
    requestAnimationFrame(() => {
      drawFrame(reduceMotion.matches ? 0 : roundedFrame < 0 ? 0 : roundedFrame);
      loader.classList.add("loaded");
      document.body.classList.add("frames-ready");
    });
  })();

  animate();

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach((section) => revealObserver.observe(section));

  document.querySelectorAll(".thumb").forEach((thumb) => {
    thumb.addEventListener("click", () => {
      document.querySelectorAll(".thumb").forEach((item) => item.classList.remove("active"));
      thumb.classList.add("active");
      const frame = thumb.dataset.frame;
      document.getElementById("productImage").src =
        `${frameFolder}/ezgif-frame-${frame}.jpg`;
    });
  });

  document.querySelectorAll(".swatch").forEach((swatch) => {
    swatch.addEventListener("click", () => {
      document.querySelectorAll(".swatch").forEach((item) => item.classList.remove("active"));
      swatch.classList.add("active");
      document.getElementById("colorName").textContent = swatch.dataset.color;
    });
  });
  document.querySelectorAll(".sizes button").forEach((size) => {
    size.addEventListener("click", () => {
      document.querySelectorAll(".sizes button").forEach((item) => item.classList.remove("active"));
      size.classList.add("active");
    });
  });

  let quantity = 1;
  const qty = document.getElementById("qty");
  document.getElementById("qtyMinus").addEventListener("click", () => {
    quantity = Math.max(1, quantity - 1);
    qty.textContent = String(quantity);
  });
  document.getElementById("qtyPlus").addEventListener("click", () => {
    quantity = Math.min(99, quantity + 1);
    qty.textContent = String(quantity);
  });

  const storageKey = "clothland-cart";
  let cart = [];
  try {
    cart = JSON.parse(localStorage.getItem(storageKey) || "[]");
  } catch (_) {
    cart = [];
  }

  function saveCart() {
    localStorage.setItem(storageKey, JSON.stringify(cart));
  }

  function cartCount() {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }

  function formatPrice(value) {
    return `$${value.toFixed(2)}`;
  }

  function renderCart() {
    const itemContainer = document.getElementById("cartItems");
    document.getElementById("cartCount").textContent = String(cartCount());
    if (!cart.length) {
      itemContainer.innerHTML = `<p class="cart-empty">Your cart is empty.</p>`;
      document.getElementById("cartSubtotal").textContent = "$0.00";
      return;
    }
    itemContainer.innerHTML = cart.map((item, index) => `
      <div class="cart-item">
        <img src="${frameUrl(item.frame)}" alt="${item.name}" />
        <div><h3>${item.name}</h3><p>${item.color} / ${item.size}</p><div class="cart-item-controls"><button data-action="minus" data-index="${index}" aria-label="Decrease ${item.name} quantity">−</button><span>${item.quantity}</span><button data-action="plus" data-index="${index}" aria-label="Increase ${item.name} quantity">+</button></div></div>
        <button class="remove-item" data-action="remove" data-index="${index}" aria-label="Remove ${item.name}">×</button>
      </div>`).join("");
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    document.getElementById("cartSubtotal").textContent = formatPrice(subtotal);
  }

  function addToCart(name = "Faux Leather Bomber Jacket") {
    const sizeButton = document.querySelector(".sizes button.active");
    const colorName = document.getElementById("colorName").textContent;
    const existing = cart.find((item) => item.name === name && item.size === (sizeButton?.textContent || "M") && item.color === colorName);
    if (existing) existing.quantity += quantity;
    else cart.push({ name, size: sizeButton?.textContent || "M", color: colorName, quantity, price: 0, frame: 1 });
    saveCart();
    renderCart();
  }

  document.getElementById("addToCart").addEventListener("click", () => {
    addToCart();
    openCart();
  });
  document.getElementById("buyNow").addEventListener("click", () => {
    addToCart();
    openCart();
  });
  document.querySelectorAll(".quick-add").forEach((button) => {
    button.addEventListener("click", () => addToCart(button.dataset.name));
  });

  const cartDrawer = document.getElementById("cartDrawer");
  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const cartButton = document.getElementById("cartButton");
  let lastFocus = null;

  function openCart() {
    lastFocus = document.activeElement;
    cartDrawer.classList.add("open");
    drawerBackdrop.classList.add("open");
    cartDrawer.setAttribute("aria-hidden", "false");
    cartButton.setAttribute("aria-expanded", "true");
    document.body.classList.add("drawer-open");
    document.getElementById("closeCart").focus();
  }

  function closeCart() {
    cartDrawer.classList.remove("open");
    drawerBackdrop.classList.remove("open");
    cartDrawer.setAttribute("aria-hidden", "true");
    cartButton.setAttribute("aria-expanded", "false");
    document.body.classList.remove("drawer-open");
    if (lastFocus) lastFocus.focus();
  }

  cartButton.addEventListener("click", openCart);
  document.getElementById("closeCart").addEventListener("click", closeCart);
  drawerBackdrop.addEventListener("click", closeCart);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && cartDrawer.classList.contains("open")) closeCart();
  });

  document.getElementById("cartItems").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const index = Number(button.dataset.index);
    if (button.dataset.action === "plus") cart[index].quantity++;
    if (button.dataset.action === "minus") cart[index].quantity--;
    if (button.dataset.action === "remove") cart.splice(index, 1);
    cart = cart.filter((item) => item.quantity > 0);
    saveCart();
    renderCart();
  });
  document.getElementById("checkoutButton").addEventListener("click", () => {
    alert("Checkout placeholder — connect this button to your checkout provider.");
  });

  const menuButton = document.getElementById("menuButton");
  const navLinks = document.getElementById("navLinks");
  menuButton.addEventListener("click", () => {
    const open = navLinks.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(open));
  });
  navLinks.addEventListener("click", (event) => {
    if (event.target.matches("a")) {
      navLinks.classList.remove("open");
      menuButton.setAttribute("aria-expanded", "false");
    }
  });

  document.getElementById("carouselNext").addEventListener("click", () => {
    document.getElementById("productCarousel").scrollBy({ left: 300, behavior: reduceMotion.matches ? "auto" : "smooth" });
  });

  document.getElementById("newsletterForm").addEventListener("submit", (event) => {
    event.preventEvent?.();
    event.preventDefault();
    document.getElementById("newsletterMessage").textContent =
      "Thank you — this placeholder form is ready to connect.";
    event.target.reset();
  });

  renderCart();
})();
