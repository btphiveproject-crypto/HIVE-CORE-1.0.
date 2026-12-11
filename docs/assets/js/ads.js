(function () {
  "use strict";
  const config = window.HIVE_AD_CONFIG || {};
  const direct = config.directAds || {};
  const adsense = config.adsense || {};
  const slotMap = adsense.slots || {};

  function safeUrl(value) {
    try {
      const url = new URL(value, window.location.href);
      return url.protocol === "https:" ? url.href : "";
    } catch (_) { return ""; }
  }

  function renderDirectCampaigns() {
    if (!direct.enabled) return;
    const campaigns = direct.campaigns || {};
    document.querySelectorAll("[data-ad-slot]").forEach(function (container) {
      const campaign = campaigns[container.dataset.adSlot];
      if (!campaign || !campaign.title || !campaign.destination) return;
      const destination = safeUrl(campaign.destination);
      if (!destination) return;
      container.replaceChildren();
      const label = document.createElement("span");
      label.className = "ad-label";
      label.textContent = campaign.label || "PUBLICITÉ";
      const title = document.createElement("strong");
      title.className = "ad-fallback-title";
      title.textContent = campaign.title;
      const description = document.createElement("span");
      description.className = "ad-fallback-copy";
      description.textContent = campaign.description || "";
      const link = document.createElement("a");
      link.href = destination;
      link.target = "_blank";
      link.rel = "sponsored noopener noreferrer";
      link.textContent = campaign.cta || "Découvrir ↗";
      container.append(label, title, description, link);
    });
  }

  function loadAdSense() {
    const publisher = adsense.publisherId || "";
    if (!adsense.enabled || !/^ca-pub-[0-9]{16}$/.test(publisher)) return;
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(publisher);
    script.crossOrigin = "anonymous";
    script.onload = function () {
      document.querySelectorAll("[data-ad-slot]").forEach(function (container) {
        const slot = slotMap[container.dataset.adSlot];
        if (!slot || !/^\d+$/.test(slot)) return;
        container.replaceChildren();
        const label = document.createElement("div");
        label.className = "ad-label";
        label.textContent = "PUBLICITÉ";
        const ins = document.createElement("ins");
        ins.className = "adsbygoogle";
        ins.style.display = "block";
        ins.dataset.adClient = publisher;
        ins.dataset.adSlot = slot;
        ins.dataset.adFormat = "auto";
        ins.dataset.fullWidthResponsive = "true";
        container.append(label, ins);
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); }
        catch (error) { console.warn("AdSense non disponible :", error); }
      });
    };
    document.head.appendChild(script);
  }

  renderDirectCampaigns();
  loadAdSense();
})();