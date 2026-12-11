(function () {
  "use strict";
  const config = window.HIVE_AD_CONFIG || {};
  const directEnabled = config.directAds && config.directAds.enabled;
  const adsense = config.adsense || {};
  const validPublisher = /^ca-pub-[0-9]{16}$/.test(adsense.publisherId || "");
  const slotMap = adsense.slots || {};

  function loadAdSense() {
    if (!adsense.enabled || !validPublisher) return;
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(adsense.publisherId);
    script.crossOrigin = "anonymous";
    script.onload = renderAdSense;
    document.head.appendChild(script);
  }

  function renderAdSense() {
    document.querySelectorAll("[data-ad-slot]").forEach(function (container) {
      const key = container.dataset.adSlot;
      const slot = slotMap[key];
      if (!slot || !/^\d+$/.test(slot)) return;
      container.innerHTML = "";
      const label = document.createElement("div");
      label.className = "ad-label";
      label.textContent = "PUBLICITÉ";
      const ins = document.createElement("ins");
      ins.className = "adsbygoogle";
      ins.style.display = "block";
      ins.dataset.adClient = adsense.publisherId;
      ins.dataset.adSlot = slot;
      ins.dataset.adFormat = "auto";
      ins.dataset.fullWidthResponsive = "true";
      container.append(label, ins);
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); }
      catch (error) { console.warn("AdSense non disponible :", error); }
    });
  }

  if (!directEnabled) {
    document.querySelectorAll(".ad-slot").forEach(function (node) { node.hidden = true; });
  }
  loadAdSense();
})();