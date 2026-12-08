(function () {
  "use strict";

  const PRESETS = {
    "indigo-mist": {
      fgColor: "#18181B",
      bgColor: "#FFFFFF",
      useGradient: true,
      gradStart: "#C2410C",
      gradEnd: "#9A3412",
      gradType: "linear",
      gradAngle: 135,
    },
    "periwinkle-slate": {
      fgColor: "#18181B",
      bgColor: "#FFFFFF",
      useGradient: false,
      gradStart: "#18181B",
      gradEnd: "#C2410C",
      gradType: "linear",
      gradAngle: 45,
    },
    "aurora-mint": {
      fgColor: "#C2410C",
      bgColor: "#FFFFFF",
      useGradient: true,
      gradStart: "#C2410C",
      gradEnd: "#EA580C",
      gradType: "linear",
      gradAngle: 120,
    },
    "lavender-plum": {
      fgColor: "#18181B",
      bgColor: "#FFFBF7",
      useGradient: true,
      gradStart: "#18181B",
      gradEnd: "#C2410C",
      gradType: "linear",
      gradAngle: 135,
    },
  };

  function normalizeUrl(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) {
      return { valid: false, value: "", error: "Enter a website URL to generate your QR code." };
    }
    const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed);
    const candidate = hasScheme ? trimmed : "https://" + trimmed;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return { valid: false, value: candidate, error: "Use an http:// or https:// web address." };
      }
      const host = parsed.hostname;
      if (host !== "localhost" && (!host.includes(".") || host.startsWith(".") || host.endsWith("."))) {
        return { valid: false, value: candidate, error: "Enter a valid domain like example.com." };
      }
      return {
        valid: true,
        value: parsed.toString(),
        hint: hasScheme ? "Valid URL encoded" : "Auto-prefixed with https:// -> " + parsed.toString(),
      };
    } catch {
      return { valid: false, value: candidate, error: "That does not look like a valid URL yet." };
    }
  }

  function escapeWifi(str) {
    return String(str || "").replace(/([\\;,:"])/g, "\\$1");
  }

  function escapeVCard(str) {
    return String(str || "")
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,");
  }

  function formatIcalDate(val) {
    if (!val) return "";
    return val.replace(/[-:]/g, "") + "00";
  }

  function buildSocialResult(raw, basePrefix, platformLabel, stripAt) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) {
      return { valid: false, value: "", error: "Enter a " + platformLabel + " username or profile URL." };
    }
    if (/^https?:\/\//i.test(trimmed)) return normalizeUrl(trimmed);
    const cleaned = stripAt ? trimmed.replace(/^@+/, "") : trimmed;
    return { valid: true, value: basePrefix + cleaned.replace(/\s+/g, ""), hint: platformLabel + " link ready" };
  }

  // All 25 QR Types
  const QR_TYPES = {
    url: {
      label: "URL",
      fields: [
        { id: "url", label: "Website URL", type: "text", mono: true, placeholder: "example.com or https://your-site.com", hint: "Missing protocols automatically receive https://.", span: 2 },
      ],
      defaults: { url: "https://quickqr.app" },
      encode(v) { return normalizeUrl(v.url); },
    },
    text: {
      label: "Text",
      fields: [{ id: "text", label: "Plain Text Message", type: "textarea", rows: 4, placeholder: "Enter any text...", span: 2 }],
      defaults: { text: "Welcome! Scan this custom QR code crafted locally in your browser." },
      encode(v) {
        if (!v.text.trim()) return { valid: false, value: "", error: "Enter plain text to encode." };
        return { valid: true, value: v.text, hint: v.text.length + " characters encoded" };
      },
    },
    email: {
      label: "Email",
      fields: [
        { id: "to", label: "Recipient Email", type: "email", placeholder: "hello@aurastudio.ai" },
        { id: "subject", label: "Subject", type: "text", placeholder: "Quick inquiry" },
        { id: "body", label: "Message", type: "textarea", rows: 3, placeholder: "Pre-filled message...", span: 2 },
      ],
      defaults: { to: "hello@aurastudio.ai", subject: "Quick collaboration inquiry", body: "Hi there, I scanned your QR code and wanted to connect!" },
      encode(v) {
        const to = v.to.trim();
        if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { valid: false, value: "", error: "Enter a valid recipient email address." };
        const p = [];
        if (v.subject.trim()) p.push("subject=" + encodeURIComponent(v.subject.trim()));
        if (v.body.trim()) p.push("body=" + encodeURIComponent(v.body.trim()));
        return { valid: true, value: "mailto:" + to + (p.length ? "?" + p.join("&") : ""), hint: "Mailto URI ready" };
      },
    },
    phone: {
      label: "Phone",
      fields: [{ id: "number", label: "Phone Number (with country code)", type: "tel", mono: true, placeholder: "+1234567890", span: 2 }],
      defaults: { number: "+14155550198" },
      encode(v) {
        const digits = v.number.trim().replace(/\D/g, "");
        if (digits.length < 5) return { valid: false, value: "", error: "Enter a valid phone number with country code." };
        return { valid: true, value: "tel:+" + digits, hint: "One-tap phone dial link ready" };
      },
    },
    sms: {
      label: "SMS",
      fields: [
        { id: "number", label: "Phone Number", type: "tel", mono: true, placeholder: "+14155550198", span: 2 },
        { id: "message", label: "SMS Message", type: "textarea", rows: 3, placeholder: "Hi!", span: 2 },
      ],
      defaults: { number: "+14155550198", message: "Hi! Reaching out via your QR code." },
      encode(v) {
        const raw = v.number.trim();
        const digits = raw.replace(/\D/g, "");
        if (digits.length < 5) return { valid: false, value: "", error: "Enter a valid phone number for SMS." };
        return { valid: true, value: "SMSTO:" + (raw.startsWith("+") ? "+" : "") + digits + ":" + v.message.trim(), hint: "SMSTO payload encoded" };
      },
    },
    whatsapp: {
      label: "WhatsApp",
      fields: [
        { id: "countryCode", label: "Country Code", type: "text", mono: true, placeholder: "+1" },
        { id: "phone", label: "Phone Number", type: "tel", mono: true, placeholder: "4155550198" },
        { id: "message", label: "Pre-filled Message", type: "textarea", rows: 3, placeholder: "Hello!", span: 2 },
      ],
      defaults: { countryCode: "+1", phone: "4155550198", message: "Hi! Reaching out via your WhatsApp QR." },
      encode(v) {
        const digits = (v.countryCode + v.phone).replace(/\D/g, "");
        if (digits.length < 6) return { valid: false, value: "", error: "Enter country code and phone number." };
        const msg = v.message.trim();
        return { valid: true, value: "https://wa.me/" + digits + (msg ? "?text=" + encodeURIComponent(msg) : ""), hint: "WhatsApp click-to-chat URL ready" };
      },
    },
    wifi: {
      label: "WiFi",
      fields: [
        { id: "ssid", label: "Network Name (SSID)", type: "text", placeholder: "StudioGuest-5G" },
        { id: "encryption", label: "Encryption", type: "select", options: [{ value: "WPA", label: "WPA / WPA2" }, { value: "WEP", label: "WEP" }, { value: "nopass", label: "None (Open)" }] },
        { id: "password", label: "Password", type: "password", mono: true, placeholder: "Network password", span: 2 },
        { id: "hidden", label: "Hidden SSID network", type: "checkbox", span: 2 },
      ],
      defaults: { ssid: "StudioGuest-5G", encryption: "WPA", password: "Connect2026", hidden: false },
      encode(v) {
        const ssid = v.ssid.trim();
        if (!ssid) return { valid: false, value: "", error: "Enter the Wi-Fi network name (SSID)." };
        if (v.encryption !== "nopass" && !v.password) return { valid: false, value: "", error: "Enter a Wi-Fi password or choose None (Open)." };
        const parts = ["T:" + v.encryption, "S:" + escapeWifi(ssid), v.encryption === "nopass" ? "" : "P:" + escapeWifi(v.password), "H:" + (v.hidden ? "true" : "false")].filter(Boolean);
        return { valid: true, value: "WIFI:" + parts.join(";") + ";;", hint: "Instant Wi-Fi join payload ready" };
      },
    },
    location: {
      label: "Location",
      fields: [
        { id: "lat", label: "Latitude", type: "text", mono: true, placeholder: "37.7749" },
        { id: "lng", label: "Longitude", type: "text", mono: true, placeholder: "-122.4194" },
        { id: "mapsUrl", label: "Or Google Maps Link (optional)", type: "url", mono: true, placeholder: "https://maps.google.com/?q=37.7749,-122.4194", hint: "Paste a Google Maps URL or fill Latitude & Longitude above.", span: 2 },
      ],
      defaults: { lat: "37.7749", lng: "-122.4194", mapsUrl: "" },
      encode(v) {
        const urlStr = v.mapsUrl.trim();
        if (urlStr) {
          const m = urlStr.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/) || urlStr.match(/[?&](?:q|ll)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
          if (m) return { valid: true, value: "geo:" + m[1] + "," + m[2], hint: "Extracted coordinates from Google Maps link" };
          return normalizeUrl(urlStr);
        }
        const lat = Number(v.lat.trim());
        const lng = Number(v.lng.trim());
        if (v.lat.trim() === "" || v.lng.trim() === "" || Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
          return { valid: false, value: "", error: "Enter valid Latitude & Longitude, or a Google Maps link." };
        }
        return { valid: true, value: "geo:" + v.lat.trim() + "," + v.lng.trim(), hint: "Geo coordinate URI ready" };
      },
    },
    vcard: {
      label: "vCard",
      fields: [
        { id: "firstName", label: "First Name", type: "text", placeholder: "Elena" },
        { id: "lastName", label: "Last Name", type: "text", placeholder: "Vance" },
        { id: "mobile", label: "Mobile", type: "tel", placeholder: "+1 415 555 0198" },
        { id: "email", label: "Email", type: "email", placeholder: "elena@aurastudio.ai" },
        { id: "company", label: "Company", type: "text", placeholder: "Aura AI Lab" },
        { id: "jobTitle", label: "Job Title", type: "text", placeholder: "Design Lead" },
        { id: "website", label: "Website", type: "url", placeholder: "https://aurastudio.ai", span: 2 },
        { id: "address", label: "Address", type: "text", placeholder: "548 Market St, San Francisco, CA", span: 2 },
      ],
      defaults: { firstName: "Elena", lastName: "Vance", mobile: "+1 415 555 0198", email: "elena@aurastudio.ai", company: "Aura AI Lab", jobTitle: "Design Lead", website: "https://aurastudio.ai", address: "548 Market St, San Francisco, CA" },
      encode(v) {
        const full = [v.firstName.trim(), v.lastName.trim()].filter(Boolean).join(" ");
        if (!full) return { valid: false, value: "", error: "Enter a First or Last Name for the vCard." };
        const lines = ["BEGIN:VCARD", "VERSION:3.0", "N:" + escapeVCard(v.lastName.trim()) + ";" + escapeVCard(v.firstName.trim()) + ";;;", "FN:" + escapeVCard(full)];
        if (v.company.trim()) lines.push("ORG:" + escapeVCard(v.company.trim()));
        if (v.jobTitle.trim()) lines.push("TITLE:" + escapeVCard(v.jobTitle.trim()));
        if (v.mobile.trim()) lines.push("TEL;TYPE=CELL:" + v.mobile.trim());
        if (v.email.trim()) lines.push("EMAIL:" + v.email.trim());
        if (v.website.trim()) { const w = normalizeUrl(v.website); lines.push("URL:" + (w.valid ? w.value : v.website.trim())); }
        if (v.address.trim()) lines.push("ADR;TYPE=WORK:;;" + escapeVCard(v.address.trim()) + ";;;;");
        lines.push("END:VCARD");
        return { valid: true, value: lines.join("\n"), hint: "vCard 3.0 contact ready" };
      },
    },
    bcard: {
      label: "Business Card",
      fields: [
        { id: "fullName", label: "Full Name", type: "text", placeholder: "Elena Vance" },
        { id: "role", label: "Role / Title", type: "text", placeholder: "Founder & Product Architect" },
        { id: "company", label: "Company", type: "text", placeholder: "Aura AI Lab" },
        { id: "phone", label: "Phone", type: "tel", placeholder: "+1 415 555 0198" },
        { id: "email", label: "Email", type: "email", placeholder: "elena@aurastudio.ai" },
        { id: "website", label: "Website", type: "url", placeholder: "https://aurastudio.ai" },
        { id: "linkedin", label: "LinkedIn URL", type: "url", placeholder: "https://linkedin.com/in/elenavance", span: 2 },
        { id: "bio", label: "Bio / Tagline", type: "textarea", rows: 2, placeholder: "Crafting privacy-first web utilities.", span: 2 },
      ],
      defaults: { fullName: "Elena Vance", role: "Founder & Product Architect", company: "Aura AI Lab", phone: "+1 415 555 0198", email: "elena@aurastudio.ai", website: "https://aurastudio.ai", linkedin: "https://linkedin.com/in/elenavance", bio: "Crafting clean, privacy-first web utilities." },
      encode(v) {
        const name = v.fullName.trim();
        if (!name) return { valid: false, value: "", error: "Enter a Full Name for the Business Card." };
        const p = name.split(/\s+/);
        const lines = ["BEGIN:VCARD", "VERSION:3.0", "N:" + escapeVCard(p.slice(1).join(" ")) + ";" + escapeVCard(p[0] || "") + ";;;", "FN:" + escapeVCard(name)];
        if (v.company.trim()) lines.push("ORG:" + escapeVCard(v.company.trim()));
        if (v.role.trim()) lines.push("TITLE:" + escapeVCard(v.role.trim()));
        if (v.phone.trim()) lines.push("TEL;TYPE=WORK,VOICE:" + v.phone.trim());
        if (v.email.trim()) lines.push("EMAIL:" + v.email.trim());
        if (v.website.trim()) { const w = normalizeUrl(v.website); lines.push("URL:" + (w.valid ? w.value : v.website.trim())); }
        if (v.linkedin.trim()) { const l = normalizeUrl(v.linkedin); lines.push("URL;TYPE=LinkedIn:" + (l.valid ? l.value : v.linkedin.trim())); }
        if (v.bio.trim()) lines.push("NOTE:" + escapeVCard(v.bio.trim()));
        lines.push("END:VCARD");
        return { valid: true, value: lines.join("\n"), hint: "Digital Business Card (vCard 3.0) ready" };
      },
    },
    facebook: {
      label: "Facebook",
      fields: [{ id: "target", label: "Facebook Username or URL", type: "text", mono: true, prefix: "https://facebook.com/", placeholder: "username or full URL", span: 2 }],
      defaults: { target: "aurastudio.ai" },
      encode(v) { return buildSocialResult(v.target, "https://facebook.com/", "Facebook", true); },
    },
    instagram: {
      label: "Instagram",
      fields: [{ id: "target", label: "Instagram Username or URL", type: "text", mono: true, prefix: "https://instagram.com/", placeholder: "@username or full URL", span: 2 }],
      defaults: { target: "aurastudio.ai" },
      encode(v) { return buildSocialResult(v.target, "https://instagram.com/", "Instagram", true); },
    },
    linkedin: {
      label: "LinkedIn",
      fields: [{ id: "target", label: "LinkedIn Handle or URL", type: "text", mono: true, prefix: "https://linkedin.com/in/", placeholder: "username or full URL", span: 2 }],
      defaults: { target: "aurastudio" },
      encode(v) {
        const raw = v.target.trim();
        if (!raw) return { valid: false, value: "", error: "Enter a LinkedIn username or URL." };
        if (/^https?:\/\//i.test(raw)) return normalizeUrl(raw);
        if (/^(company|in|school)\//i.test(raw)) return { valid: true, value: "https://linkedin.com/" + raw.replace(/\s+/g, ""), hint: "LinkedIn URL ready" };
        return buildSocialResult(raw, "https://linkedin.com/in/", "LinkedIn", true);
      },
    },
    youtube: {
      label: "YouTube",
      fields: [{ id: "target", label: "YouTube Channel or Video URL", type: "text", mono: true, prefix: "https://youtube.com/", placeholder: "@channel or full URL", span: 2 }],
      defaults: { target: "@aurastudio" },
      encode(v) {
        const raw = v.target.trim();
        if (!raw) return { valid: false, value: "", error: "Enter a YouTube channel or video URL." };
        if (/^https?:\/\//i.test(raw)) return normalizeUrl(raw);
        return { valid: true, value: "https://youtube.com/" + (raw.startsWith("@") ? raw : "@" + raw).replace(/\s+/g, ""), hint: "YouTube URL ready" };
      },
    },
    tiktok: {
      label: "TikTok",
      fields: [{ id: "target", label: "TikTok Username or Video URL", type: "text", mono: true, prefix: "https://tiktok.com/@", placeholder: "@username or full URL", span: 2 }],
      defaults: { target: "@aurastudio" },
      encode(v) { return buildSocialResult(v.target, "https://tiktok.com/@", "TikTok", true); },
    },
    twitter: {
      label: "Twitter (X)",
      fields: [{ id: "target", label: "X / Twitter Username or Tweet URL", type: "text", mono: true, prefix: "https://x.com/", placeholder: "@handle or full URL", span: 2 }],
      defaults: { target: "aurastudio" },
      encode(v) { return buildSocialResult(v.target, "https://x.com/", "X (Twitter)", true); },
    },
    bitcoin: {
      label: "Bitcoin",
      fields: [
        { id: "address", label: "Bitcoin Wallet Address", type: "text", mono: true, placeholder: "bc1q...", span: 2 },
        { id: "amount", label: "Amount (BTC)", type: "text", mono: true, placeholder: "0.0025" },
        { id: "label", label: "Label / Message", type: "text", placeholder: "Coffee Support" },
      ],
      defaults: { address: "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh", amount: "0.0025", label: "QUICK QR Tip" },
      encode(v) {
        const addr = v.address.trim();
        if (addr.length < 20) return { valid: false, value: "", error: "Enter a valid Bitcoin wallet address." };
        const p = [];
        if (v.amount.trim()) p.push("amount=" + encodeURIComponent(v.amount.trim()));
        if (v.label.trim()) p.push("label=" + encodeURIComponent(v.label.trim()));
        return { valid: true, value: "bitcoin:" + addr + (p.length ? "?" + p.join("&") : ""), hint: "BIP-21 Bitcoin payment URI ready" };
      },
    },
    ethereum: {
      label: "Ethereum",
      fields: [
        { id: "address", label: "Ethereum Wallet Address", type: "text", mono: true, placeholder: "0x...", span: 2 },
        { id: "amount", label: "Amount (ETH)", type: "text", mono: true, placeholder: "0.05", span: 2 },
      ],
      defaults: { address: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F", amount: "0.05" },
      encode(v) {
        const addr = v.address.trim();
        if (!/^0x[a-fA-F0-9]{40}$/.test(addr)) return { valid: false, value: "", error: "Enter a valid 42-character Ethereum address (0x...)." };
        const amt = v.amount.trim();
        return { valid: true, value: "ethereum:" + addr + (amt ? "?value=" + encodeURIComponent(amt) : ""), hint: "Ethereum payment URI ready" };
      },
    },
    upi: {
      label: "UPI",
      fields: [
        { id: "upiId", label: "UPI ID", type: "text", mono: true, placeholder: "example@upi" },
        { id: "name", label: "Payee Name", type: "text", placeholder: "Aura Studio" },
        { id: "amount", label: "Amount (INR)", type: "text", mono: true, placeholder: "499" },
        { id: "note", label: "Note", type: "text", placeholder: "Invoice #104" },
      ],
      defaults: { upiId: "aurastudio@upi", name: "Aura Studio", amount: "499", note: "Design Service" },
      encode(v) {
        const pa = v.upiId.trim();
        if (!pa || !pa.includes("@")) return { valid: false, value: "", error: "Enter a valid UPI ID such as name@upi." };
        const p = ["pa=" + encodeURIComponent(pa)];
        if (v.name.trim()) p.push("pn=" + encodeURIComponent(v.name.trim()));
        if (v.amount.trim()) p.push("am=" + encodeURIComponent(v.amount.trim()));
        if (v.note.trim()) p.push("tn=" + encodeURIComponent(v.note.trim()));
        p.push("cu=INR");
        return { valid: true, value: "upi://pay?" + p.join("&"), hint: "UPI payment deep link ready" };
      },
    },
    paypal: {
      label: "PayPal",
      fields: [
        { id: "target", label: "PayPal.me Username or Email", type: "text", mono: true, placeholder: "aurastudio", span: 2 },
        { id: "amount", label: "Amount", type: "text", mono: true, placeholder: "25" },
        { id: "currency", label: "Currency", type: "select", options: [{ value: "USD", label: "USD ($)" }, { value: "EUR", label: "EUR (€)" }, { value: "GBP", label: "GBP (£)" }, { value: "CAD", label: "CAD ($)" }, { value: "AUD", label: "AUD ($)" }, { value: "INR", label: "INR (₹)" }] },
      ],
      defaults: { target: "aurastudio", amount: "25", currency: "USD" },
      encode(v) {
        const target = v.target.trim();
        if (!target) return { valid: false, value: "", error: "Enter a PayPal.me username or PayPal email." };
        const amt = v.amount.trim();
        if (target.includes("@")) {
          const p = ["cmd=_xclick", "business=" + encodeURIComponent(target), "currency_code=" + v.currency];
          if (amt) p.push("amount=" + encodeURIComponent(amt));
          return { valid: true, value: "https://www.paypal.com/cgi-bin/webscr?" + p.join("&"), hint: "PayPal checkout link ready" };
        }
        const user = target.replace(/^https?:\/\/(www\.)?paypal\.me\//i, "").replace(/^@+/, "");
        return { valid: true, value: "https://paypal.me/" + user + (amt ? "/" + encodeURIComponent(amt) + v.currency : ""), hint: "PayPal.me link ready" };
      },
    },
    event: {
      label: "Event",
      fields: [
        { id: "title", label: "Event Title", type: "text", placeholder: "AI Design Summit", span: 2 },
        { id: "start", label: "Start Date & Time", type: "datetime-local" },
        { id: "end", label: "End Date & Time", type: "datetime-local" },
        { id: "location", label: "Location", type: "text", placeholder: "San Francisco", span: 2 },
        { id: "description", label: "Description", type: "textarea", rows: 2, placeholder: "Event details...", span: 2 },
      ],
      defaults: { title: "Aura AI Design Workshop", start: "2026-12-15T10:00", end: "2026-12-15T12:00", location: "Studio Hall A, San Francisco", description: "Hands-on session covering creative AI tools." },
      encode(v) {
        const title = v.title.trim();
        if (!title) return { valid: false, value: "", error: "Enter an Event Title." };
        const lines = ["BEGIN:VEVENT", "SUMMARY:" + escapeVCard(title)];
        if (v.start) lines.push("DTSTART:" + formatIcalDate(v.start));
        if (v.end) lines.push("DTEND:" + formatIcalDate(v.end));
        if (v.location.trim()) lines.push("LOCATION:" + escapeVCard(v.location.trim()));
        if (v.description.trim()) lines.push("DESCRIPTION:" + escapeVCard(v.description.trim()));
        lines.push("END:VEVENT");
        return { valid: true, value: lines.join("\n"), hint: "iCalendar VEVENT ready" };
      },
    },
    zoom: {
      label: "Zoom",
      fields: [
        { id: "meeting", label: "Zoom Meeting ID or Join URL", type: "text", mono: true, placeholder: "84219503312" },
        { id: "passcode", label: "Passcode (optional)", type: "text", mono: true, placeholder: "aura2026" },
      ],
      defaults: { meeting: "84219503312", passcode: "aura2026" },
      encode(v) {
        const raw = v.meeting.trim();
        if (!raw) return { valid: false, value: "", error: "Enter a Zoom Meeting ID or Join URL." };
        const pwd = v.passcode.trim();
        if (/^https?:\/\//i.test(raw)) {
          const check = normalizeUrl(raw);
          if (!check.valid) return check;
          const u = new URL(check.value);
          if (pwd && !u.searchParams.has("pwd")) u.searchParams.set("pwd", pwd);
          return { valid: true, value: u.toString(), hint: "Zoom join link ready" };
        }
        const digits = raw.replace(/[\s-]/g, "");
        if (!/^\d{6,14}$/.test(digits)) return { valid: false, value: "", error: "Enter a numeric Zoom Meeting ID or full URL." };
        return { valid: true, value: "https://zoom.us/j/" + digits + (pwd ? "?pwd=" + encodeURIComponent(pwd) : ""), hint: "Zoom one-scan join link ready" };
      },
    },
    spotify: {
      label: "Spotify",
      fields: [{ id: "url", label: "Spotify URL", type: "url", mono: true, placeholder: "https://open.spotify.com/...", span: 2 }],
      defaults: { url: "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M" },
      encode(v) {
        const raw = v.url.trim();
        if (!raw) return { valid: false, value: "", error: "Enter a Spotify URL." };
        return raw.startsWith("spotify:") ? { valid: true, value: raw, hint: "Spotify URI encoded" } : normalizeUrl(raw);
      },
    },
    appstore: {
      label: "App Store",
      fields: [{ id: "url", label: "Apple App Store URL", type: "url", mono: true, placeholder: "https://apps.apple.com/...", span: 2 }],
      defaults: { url: "https://apps.apple.com/us/app/id389801252" },
      encode(v) { return normalizeUrl(v.url); },
    },
    playstore: {
      label: "Google Play",
      fields: [{ id: "url", label: "Google Play Store URL", type: "url", mono: true, placeholder: "https://play.google.com/store/apps/...", span: 2 }],
      defaults: { url: "https://play.google.com/store/apps/details?id=com.android.chrome" },
      encode(v) { return normalizeUrl(v.url); },
    },
  };

  // 22 Custom Frames Library
  const FRAMES = [
    { id: "none", name: "None", style: "none", text: "SCAN ME", color: "#F97316" },
    { id: "scan-top", name: "Scan Me Top", style: "scan-top", text: "SCAN ME", color: "#F97316" },
    { id: "scan-bottom", name: "Scan Me Bottom", style: "scan-bottom", text: "SCAN ME", color: "#EA580C" },
    { id: "minimal-box", name: "Minimal Box", style: "minimal-box", text: "SCAN ME", color: "#18181B" },
    { id: "phone-frame", name: "Phone Frame", style: "phone", text: "SCAN HERE", color: "#18181B" },
    { id: "badge-frame", name: "Badge Frame", style: "badge", text: "SCAN ME", color: "#F97316" },
    { id: "pill-bottom", name: "Pill Dashed", style: "pill-bottom", text: "OPEN LINK", color: "#EA580C" },
    { id: "polaroid", name: "Polaroid", style: "polaroid", text: "SCAN TO VIEW", color: "#18181B" },
    { id: "wifi-top", name: "Wi-Fi Join", style: "scan-top", text: "FREE WI-FI", color: "#0284C7" },
    { id: "menu-badge", name: "Menu Badge", style: "badge", text: "VIEW MENU", color: "#B45309" },
    { id: "pay-top", name: "Pay Here", style: "scan-top", text: "SCAN TO PAY", color: "#047857" },
    { id: "follow-bottom", name: "Follow Us", style: "scan-bottom", text: "FOLLOW US", color: "#9333EA" },
    { id: "save-contact", name: "Save Contact", style: "pill-bottom", text: "SAVE CONTACT", color: "#1D4ED8" },
    { id: "whatsapp-badge", name: "Chat Badge", style: "badge", text: "CHAT WITH US", color: "#059669" },
    { id: "vip-gold", name: "VIP Gold", style: "scan-bottom", text: "VIP ACCESS", color: "#A16207" },
    { id: "rose-card", name: "Rose Card", style: "polaroid", text: "SPECIAL OFFER", color: "#BE185D" },
    { id: "obsidian-box", name: "Obsidian Box", style: "minimal-box", text: "SCAN ME", color: "#0F172A" },
    { id: "rsvp-top", name: "Event RSVP", style: "scan-top", text: "EVENT RSVP", color: "#1D4ED8" },
    { id: "download-app", name: "Get App", style: "badge", text: "GET THE APP", color: "#2563EB" },
    { id: "listen-pill", name: "Listen Now", style: "pill-bottom", text: "LISTEN NOW", color: "#0D9488" },
    { id: "review-us", name: "Review Us", style: "scan-bottom", text: "LEAVE REVIEW", color: "#0F766E" },
    { id: "join-zoom", name: "Join Meeting", style: "phone", text: "JOIN CALL", color: "#1D4ED8" },
  ];

  // 56 Curated QR Design Templates (First 7 in Quick Strip + 49 more = 56 total!)
  const BASE_TEMPLATES = [
    { id: "none", name: "None / Reset", cat: "minimal", fgColor: "#18181B", bgColor: "#FFFFFF", useGradient: true, gradStart: "#C2410C", gradEnd: "#9A3412", gradType: "linear", gradAngle: 135, dotStyle: "rounded", cornerSquareStyle: "extra-rounded", cornerDotStyle: "dot", frameId: "none" },
    { id: "festive-gold", name: "Festive Gold", cat: "vibrant", fgColor: "#92400E", bgColor: "#FFFBEB", useGradient: true, gradStart: "#B45309", gradEnd: "#D97706", gradType: "linear", gradAngle: 135, dotStyle: "classy-rounded", cornerSquareStyle: "extra-rounded", cornerDotStyle: "dot", frameId: "vip-gold" },
    { id: "floral-mint", name: "Floral Mint", cat: "pastel", fgColor: "#0F766E", bgColor: "#F0FDFA", useGradient: true, gradStart: "#0D9488", gradEnd: "#059669", gradType: "linear", gradAngle: 120, dotStyle: "dots", cornerSquareStyle: "dot", cornerDotStyle: "dot", frameId: "pill-bottom" },
    { id: "purple-badge", name: "Purple Badge", cat: "framed", fgColor: "#4C1D95", bgColor: "#FFFFFF", useGradient: true, gradStart: "#6D28D9", gradEnd: "#4338CA", gradType: "linear", gradAngle: 45, dotStyle: "rounded", cornerSquareStyle: "extra-rounded", cornerDotStyle: "dot", frameId: "badge-frame" },
    { id: "holiday-green", name: "Holiday Green", cat: "vibrant", fgColor: "#14532D", bgColor: "#F0FDF4", useGradient: true, gradStart: "#15803D", gradEnd: "#0F766E", gradType: "radial", gradAngle: 0, dotStyle: "classy", cornerSquareStyle: "square", cornerDotStyle: "dot", frameId: "scan-bottom" },
    { id: "heart-pink", name: "Heart Pink", cat: "pastel", fgColor: "#9D174D", bgColor: "#FDF2F8", useGradient: true, gradStart: "#BE185D", gradEnd: "#7E22CE", gradType: "linear", gradAngle: 135, dotStyle: "dots", cornerSquareStyle: "extra-rounded", cornerDotStyle: "dot", frameId: "rose-card" },
    { id: "pastel-celebration", name: "Pastel Mist", cat: "pastel", fgColor: "#3730A3", bgColor: "#EEF2FF", useGradient: true, gradStart: "#4F46E5", gradEnd: "#9333EA", gradType: "linear", gradAngle: 90, dotStyle: "extra-rounded", cornerSquareStyle: "extra-rounded", cornerDotStyle: "dot", frameId: "scan-top" },
  ];

  const EXTRA_TEMPLATE_SEEDS = [
    ["Indigo Frost", "pastel", "#4338CA", "#0284C7", "#F8FAFC", "rounded", "extra-rounded", "dot", "none"],
    ["Seafoam Calm", "pastel", "#0F766E", "#2563EB", "#F0FDFA", "dots", "dot", "dot", "none"],
    ["Periwinkle Glow", "pastel", "#3730A3", "#7C3AED", "#EEF2FF", "classy-rounded", "extra-rounded", "dot", "minimal-box"],
    ["Rose Quartz", "pastel", "#BE123C", "#9333EA", "#FFF1F2", "rounded", "dot", "dot", "rose-card"],
    ["Lavender Dream", "pastel", "#5B21B6", "#4F46E5", "#FAF5FF", "extra-rounded", "extra-rounded", "dot", "none"],
    ["Mint Breeze", "pastel", "#047857", "#0EA5E9", "#ECFDF5", "dots", "extra-rounded", "dot", "listen-pill"],
    ["Sky Silk", "pastel", "#0369A1", "#4F46E5", "#F0F9FF", "rounded", "square", "dot", "wifi-top"],
    ["Peach Blossom", "pastel", "#C2410C", "#BE185D", "#FFF7ED", "classy-rounded", "extra-rounded", "dot", "none"],
    ["Glacier Ink", "minimal", "#0F172A", "#334155", "#FFFFFF", "square", "square", "square", "none"],
    ["Swiss Mono", "minimal", "#1E293B", "#1E293B", "#F8FAFC", "square", "square", "square", "minimal-box"],
    ["Soft Graphite", "minimal", "#334155", "#475569", "#FFFFFF", "rounded", "extra-rounded", "square", "none"],
    ["Nordic Slate", "minimal", "#1E293B", "#4338CA", "#F1F5F9", "classy", "square", "dot", "obsidian-box"],
    ["Pure Dots", "minimal", "#0F172A", "#0F172A", "#FFFFFF", "dots", "dot", "dot", "none"],
    ["Editorial Ink", "minimal", "#27272A", "#52525B", "#FAFAFA", "classy-rounded", "extra-rounded", "square", "polaroid"],
    ["Cobalt Edge", "vibrant", "#1D4ED8", "#0284C7", "#FFFFFF", "rounded", "square", "dot", "none"],
    ["Emerald Pulse", "vibrant", "#047857", "#0D9488", "#FFFFFF", "dots", "extra-rounded", "dot", "pay-top"],
    ["Royal Violet", "vibrant", "#5B21B6", "#C026D3", "#FFFFFF", "classy-rounded", "dot", "dot", "none"],
    ["Crimson Studio", "vibrant", "#B91C1C", "#EA580C", "#FFFFFF", "rounded", "extra-rounded", "square", "none"],
    ["Deep Ocean", "vibrant", "#1E3A8A", "#0D9488", "#F8FAFC", "extra-rounded", "extra-rounded", "dot", "scan-bottom"],
    ["Amethyst Core", "vibrant", "#6D28D9", "#2563EB", "#FAF5FF", "dots", "dot", "dot", "follow-bottom"],
    ["Amber Flame", "vibrant", "#B45309", "#DC2626", "#FFFBEB", "classy", "square", "dot", "menu-badge"],
    ["Teal Horizon", "vibrant", "#0F766E", "#1D4ED8", "#F0FDFA", "rounded", "extra-rounded", "dot", "none"],
    ["Midnight Neon", "vibrant", "#312E81", "#059669", "#FFFFFF", "dots", "extra-rounded", "dot", "scan-top"],
    ["Plum Velvet", "vibrant", "#701A75", "#4338CA", "#FDF4FF", "classy-rounded", "dot", "dot", "none"],
    ["Scan Top Indigo", "framed", "#3730A3", "#4F46E5", "#FFFFFF", "rounded", "extra-rounded", "dot", "scan-top"],
    ["Scan Bottom Mint", "framed", "#0F766E", "#047857", "#FFFFFF", "dots", "dot", "dot", "scan-bottom"],
    ["Phone Showcase", "framed", "#1E293B", "#4F46E5", "#FFFFFF", "rounded", "extra-rounded", "dot", "phone-frame"],
    ["Badge Pro", "framed", "#4338CA", "#6D28D9", "#FFFFFF", "classy-rounded", "extra-rounded", "dot", "badge-frame"],
    ["Wi-Fi Card", "framed", "#0369A1", "#2563EB", "#F0F9FF", "rounded", "dot", "dot", "wifi-top"],
    ["Cafe Menu", "framed", "#92400E", "#B45309", "#FFFBEB", "classy", "extra-rounded", "dot", "menu-badge"],
    ["Pay Instant", "framed", "#065F46", "#0D9488", "#ECFDF5", "square", "extra-rounded", "dot", "pay-top"],
    ["Social Growth", "framed", "#7E22CE", "#BE185D", "#FAF5FF", "dots", "dot", "dot", "follow-bottom"],
    ["Contact Card", "framed", "#1E40AF", "#0284C7", "#EFF6FF", "rounded", "extra-rounded", "square", "save-contact"],
    ["WhatsApp Desk", "framed", "#047857", "#15803D", "#F0FDF4", "extra-rounded", "dot", "dot", "whatsapp-badge"],
    ["VIP Pass", "framed", "#854D0E", "#B45309", "#FEFCE8", "classy-rounded", "square", "dot", "vip-gold"],
    ["Boutique Tag", "framed", "#9D174D", "#BE123C", "#FFF1F2", "dots", "extra-rounded", "dot", "rose-card"],
    ["Event Invite", "framed", "#3730A3", "#7C3AED", "#EEF2FF", "rounded", "extra-rounded", "dot", "rsvp-top"],
    ["App Launch", "framed", "#1D4ED8", "#4338CA", "#EFF6FF", "extra-rounded", "dot", "dot", "download-app"],
    ["Podcast Drop", "framed", "#0F766E", "#4338CA", "#F0FDFA", "dots", "extra-rounded", "dot", "listen-pill"],
    ["Feedback Box", "framed", "#6D28D9", "#4F46E5", "#F5F3FF", "rounded", "square", "dot", "review-us"],
    ["Zoom Room", "framed", "#1E3A8A", "#2563EB", "#FFFFFF", "rounded", "extra-rounded", "dot", "join-zoom"],
    ["Cloud Lilac", "pastel", "#5B21B6", "#2563EB", "#F5F3FF", "dots", "extra-rounded", "dot", "none"],
    ["Sage Studio", "pastel", "#3F6212", "#0F766E", "#F7FEE7", "classy-rounded", "dot", "dot", "none"],
    ["Cobalt Mist", "pastel", "#1E40AF", "#4F46E5", "#EFF6FF", "rounded", "extra-rounded", "dot", "none"],
    ["Berry Sorbet", "vibrant", "#9D174D", "#4F46E5", "#FDF2F8", "extra-rounded", "dot", "dot", "none"],
    ["Charcoal Crisp", "minimal", "#0F172A", "#1E293B", "#FFFFFF", "rounded", "square", "square", "none"],
    ["Slate Dots", "minimal", "#334155", "#0F766E", "#F8FAFC", "dots", "dot", "dot", "none"],
    ["Sapphire Line", "vibrant", "#1D4ED8", "#4338CA", "#FFFFFF", "classy", "square", "dot", "minimal-box"],
    ["Aurora Fade", "pastel", "#0D9488", "#6D28D9", "#F8FAFC", "rounded", "extra-rounded", "dot", "polaroid"],
  ];

  const TEMPLATES = [
    ...BASE_TEMPLATES,
    ...EXTRA_TEMPLATE_SEEDS.map((s, idx) => ({
      id: "tpl-" + (idx + 8),
      name: s[0],
      cat: s[1],
      fgColor: s[2],
      bgColor: s[4],
      useGradient: s[2] !== s[3],
      gradStart: s[2],
      gradEnd: s[3],
      gradType: idx % 4 === 0 ? "radial" : "linear",
      gradAngle: (idx * 30) % 360,
      dotStyle: s[5],
      cornerSquareStyle: s[6],
      cornerDotStyle: s[7],
      frameId: s[8],
    })),
  ];

  // 61 Brand & App Logos across 3 categorized sections (100% self-contained inline base64 SVG badges)
  const LOGO_GROUPS = [
    {
      id: "social-messaging",
      title: "Social & Messaging",
      items: [
        { slug: "youtube", name: "YouTube", color: "FF0000" },
        { slug: "facebook", name: "Facebook", color: "0866FF" },
        { slug: "whatsapp", name: "WhatsApp", color: "25D366" },
        { slug: "instagram", name: "Instagram", color: "E4405F" },
        { slug: "linkedin", name: "LinkedIn", color: "0A66C2" },
        { slug: "telegram", name: "Telegram", color: "26A5E4" },
        { slug: "x", name: "X (Twitter)", color: "000000" },
        { slug: "messenger", name: "Messenger", color: "00B2FF" },
        { slug: "tiktok", name: "TikTok", color: "000000" },
        { slug: "snapchat", name: "Snapchat", color: "FFC700" },
        { slug: "skype", name: "Skype", color: "00AFF0" },
        { slug: "pinterest", name: "Pinterest", color: "BD081C" },
        { slug: "reddit", name: "Reddit", color: "FF4500" },
        { slug: "discord", name: "Discord", color: "5865F2" },
        { slug: "twitch", name: "Twitch", color: "9146FF" },
        { slug: "threads", name: "Threads", color: "000000" },
        { slug: "viber", name: "Viber", color: "7360F2" },
        { slug: "line", name: "LINE", color: "00C300" },
        { slug: "wechat", name: "WeChat", color: "07C160" },
        { slug: "slack", name: "Slack", color: "4A154B" },
        { slug: "github", name: "GitHub", color: "181717" },
        { slug: "dribbble", name: "Dribbble", color: "EA4C89" },
        { slug: "behance", name: "Behance", color: "1769FF" },
        { slug: "medium", name: "Medium", color: "000000" },
        { slug: "quora", name: "Quora", color: "B92B27" },
      ],
    },
    {
      id: "tech-streaming",
      title: "Tech, Music & Streaming",
      items: [
        { slug: "spotify", name: "Spotify", color: "1DB954" },
        { slug: "apple", name: "Apple", color: "000000" },
        { slug: "google", name: "Google", color: "4285F4" },
        { slug: "android", name: "Android", color: "34A853" },
        { slug: "playstation", name: "PlayStation", color: "003791" },
        { slug: "xbox", name: "Xbox", color: "107C10" },
        { slug: "steam", name: "Steam", color: "000000" },
        { slug: "netflix", name: "Netflix", color: "E50914" },
        { slug: "soundcloud", name: "SoundCloud", color: "FF5500" },
        { slug: "vimeo", name: "Vimeo", color: "1AB7EA" },
        { slug: "zoom", name: "Zoom", color: "2D8CFF" },
        { slug: "dropbox", name: "Dropbox", color: "0061FF" },
        { slug: "microsoft", name: "Microsoft", color: "00A4EF" },
        { slug: "googlechrome", name: "Chrome", color: "4285F4" },
        { slug: "notion", name: "Notion", color: "000000" },
        { slug: "figma", name: "Figma", color: "F24E1E" },
        { slug: "canva", name: "Canva", color: "00C4CC" },
        { slug: "wordpress", name: "WordPress", color: "21759B" },
        { slug: "shazam", name: "Shazam", color: "0088FF" },
      ],
    },
    {
      id: "payments-travel",
      title: "Payments, Shopping & Travel",
      items: [
        { slug: "paypal", name: "PayPal", color: "003087" },
        { slug: "stripe", name: "Stripe", color: "635BFF" },
        { slug: "visa", name: "Visa", color: "1A1F71" },
        { slug: "mastercard", name: "Mastercard", color: "EB001B" },
        { slug: "bitcoin", name: "Bitcoin", color: "F7931A" },
        { slug: "ethereum", name: "Ethereum", color: "3C3C3D" },
        { slug: "googlepay", name: "Google Pay", color: "4285F4" },
        { slug: "applepay", name: "Apple Pay", color: "000000" },
        { slug: "amazon", name: "Amazon", color: "FFA41B" },
        { slug: "shopify", name: "Shopify", color: "7AB55C" },
        { slug: "airbnb", name: "Airbnb", color: "FF5A5F" },
        { slug: "uber", name: "Uber", color: "000000" },
        { slug: "starbucks", name: "Starbucks", color: "00704A" },
        { slug: "mcdonalds", name: "McDonald's", color: "FFC72C" },
        { slug: "burgerking", name: "Burger King", color: "D62300" },
        { slug: "ups", name: "UPS", color: "351C15" },
        { slug: "dhl", name: "DHL", color: "D40511" },
      ],
    },
  ];

  // Quick-select strip logos (None + 6 brands + "+60 More")
  const QUICK_LOGOS = ["youtube", "facebook", "whatsapp", "instagram", "linkedin", "telegram"];

  // Self-contained 64x64 brand vector SVG badges (zero external CDN calls)
  const BRAND_SVG_BODY = {
    youtube:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#FF0000"/>' +
      '<rect x="13" y="19" width="38" height="26" rx="7" fill="#FFFFFF"/>' +
      '<polygon points="28,26 40,32 28,38" fill="#FF0000"/>',
    facebook:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#0866FF"/>' +
      '<path d="M35.5 52V35h5.7l.9-6.6h-6.6v-4.2c0-1.9.5-3.2 3.3-3.2h3.5v-5.9c-.6-.1-2.7-.3-5.1-.3-5.1 0-8.6 3.1-8.6 8.8v4.8H23v6.6h5.6V52h6.9z" fill="#FFFFFF"/>',
    whatsapp:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#25D366"/>' +
      '<path d="M32 14c-9.9 0-18 7.8-18 17.5 0 3.3.9 6.5 2.7 9.2L14 50l9.6-2.5c2.6 1.4 5.5 2.1 8.4 2.1 9.9 0 18-7.8 18-17.5S41.9 14 32 14z" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linejoin="round"/>' +
      '<path d="M25.5 24.5c-.5-1.1-1-1.1-1.5-1.1h-1.3c-.5 0-1.2.2-1.8.9-.6.7-2.3 2.2-2.3 5.4s2.3 6.3 2.7 6.7c.3.4 4.5 7.2 11.2 9.8 5.5 2.2 6.7 1.7 7.9 1.6 1.2-.1 3.9-1.6 4.4-3.1.5-1.5.5-2.8.4-3.1-.2-.3-.6-.4-1.3-.8-.7-.3-3.9-1.9-4.5-2.1-.6-.2-1-.3-1.5.3-.4.7-1.7 2.1-2.1 2.5-.4.4-.8.5-1.4.2-.7-.3-2.8-1-5.3-3.3-2-1.7-3.3-3.9-3.7-4.6-.4-.7 0-1 .3-1.3.3-.3.7-.8 1-1.2.3-.4.4-.7.6-1.1.2-.4.1-.8-.1-1.1z" fill="#FFFFFF"/>',
    instagram:
      '<defs><linearGradient id="ig-g" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#F58529"/><stop offset="35%" stop-color="#DD2A7B"/><stop offset="70%" stop-color="#8134AF"/><stop offset="100%" stop-color="#515BD4"/></linearGradient></defs>' +
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="url(#ig-g)"/>' +
      '<rect x="15" y="15" width="34" height="34" rx="10" fill="none" stroke="#FFFFFF" stroke-width="3.6"/>' +
      '<circle cx="32" cy="32" r="8" fill="none" stroke="#FFFFFF" stroke-width="3.6"/>' +
      '<circle cx="42" cy="22" r="2.3" fill="#FFFFFF"/>',
    linkedin:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#0A66C2"/>' +
      '<circle cx="20" cy="21" r="3.4" fill="#FFFFFF"/>' +
      '<rect x="17" y="27" width="6" height="19" rx="1" fill="#FFFFFF"/>' +
      '<path d="M28 27h5.6v2.7c.9-1.6 2.8-3.2 5.9-3.2 5.1 0 7.5 3.2 7.5 8.2V46h-6v-9.6c0-2.6-.9-4.3-3.4-4.3-2.1 0-3.6 1.4-3.6 4.1V46h-6V27z" fill="#FFFFFF"/>',
    telegram:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#26A5E4"/>' +
      '<path d="M47 18L15 30.5c-2.1.8-2.1 2-.4 2.6l8.2 2.6 19-12c.9-.5 1.7-.2 1 .4L27.4 38l-.6 8.4c.9 0 1.3-.4 1.8-.9l4.2-4.1 8.8 6.5c1.6.9 2.8.4 3.2-1.5L50 20.8c.6-2.4-.9-3.5-3-2.8z" fill="#FFFFFF"/>',
    x:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#0F172A"/>' +
      '<path d="M18 16h7.2l9.1 12.2L44.8 16H49L36.2 30.7 50 48h-7.2l-9.7-13L21.8 48h-4.2l13.6-15.6L18 16zm5.3 2.8l18.3 26.4h3.1L26.4 18.8h-3.1z" fill="#FFFFFF"/>',
    messenger:
      '<defs><linearGradient id="msg-g" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#0099FF"/><stop offset="55%" stop-color="#A033FF"/><stop offset="100%" stop-color="#FF5280"/></linearGradient></defs>' +
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="url(#msg-g)"/>' +
      '<path d="M32 14c-10.2 0-18 7.5-18 17.2 0 5.4 2.5 10.1 6.6 13.2v6.2l6.1-3.4c1.7.5 3.5.7 5.3.7 10.2 0 18-7.5 18-17.2S42.2 14 32 14z" fill="#FFFFFF"/>' +
      '<path d="M21 35.5l8-8.5 4.3 4.3 7.7-4.3-8 8.5-4.3-4.3-7.7 4.3z" fill="url(#msg-g)"/>',
    tiktok:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#111827"/>' +
      '<path d="M36 16v18.5a8.5 8.5 0 1 1-6-8.1v5.2a3.5 3.5 0 1 0 2.5 3.3V16H36c.6 4.4 3.8 7.8 8 8.3V29c-3.3-.2-6.1-1.6-8-3.8z" fill="#25F4EE" transform="translate(-1.3,-1.3)"/>' +
      '<path d="M36 16v18.5a8.5 8.5 0 1 1-6-8.1v5.2a3.5 3.5 0 1 0 2.5 3.3V16H36c.6 4.4 3.8 7.8 8 8.3V29c-3.3-.2-6.1-1.6-8-3.8z" fill="#FE2C55" transform="translate(1.3,1.3)"/>' +
      '<path d="M36 16v18.5a8.5 8.5 0 1 1-6-8.1v5.2a3.5 3.5 0 1 0 2.5 3.3V16H36c.6 4.4 3.8 7.8 8 8.3V29c-3.3-.2-6.1-1.6-8-3.8z" fill="#FFFFFF"/>',
    snapchat:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#FFFC00"/>' +
      '<path d="M32 14c-5.5 0-9.5 4-9.5 9.8v4.2c-1.2.4-2.8.1-3.3.9-.4.7.7 1.8 2.2 2.4.4.2 1.2.6.9 1.6-.7 2.2-3.4 4.5-6.6 5.4-1.1.3-1.2 1.6.3 2 1.9.5 3.5 1 4.1 2.2.5 1 .4 2 1.6 2 1.5 0 3.3-1 5.4-1 2.2 0 3.2 1.7 4.9 1.7s2.7-1.7 4.9-1.7c2.1 0 3.9 1 5.4 1 1.2 0 1.1-1 1.6-2 .6-1.2 2.2-1.7 4.1-2.2 1.5-.4 1.4-1.7.3-2-3.2-.9-5.9-3.2-6.6-5.4-.3-1 .5-1.4.9-1.6 1.5-.6 2.6-1.7 2.2-2.4-.5-.8-2.1-.5-3.3-.9v-4.2C41.5 18 37.5 14 32 14z" fill="#FFFFFF" stroke="#111827" stroke-width="2.4" stroke-linejoin="round"/>',
    skype:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#00AFF0"/>' +
      '<circle cx="24" cy="24" r="9" fill="#FFFFFF"/>' +
      '<circle cx="40" cy="40" r="9" fill="#FFFFFF"/>' +
      '<circle cx="32" cy="32" r="15" fill="#FFFFFF"/>' +
      '<text x="32" y="39" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="22" fill="#00AFF0">S</text>',
    pinterest:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#E60023"/>' +
      '<path d="M32.4 14c-9.8 0-16.4 6.6-16.4 14.3 0 4.3 2.1 7.6 5.3 8.9.5.2.9 0 1.1-.6l.7-2.6c.2-.6.1-.8-.3-1.3-.9-1.1-1.5-2.6-1.5-4.6 0-5.9 4.5-10.2 10.7-10.2 5.6 0 9.1 3.4 9.1 8.6 0 6.1-3.1 10.6-7.1 10.6-2.2 0-3.9-1.8-3.4-4 .6-2.6 1.9-5.4 1.9-7.3 0-1.7-.9-3.1-2.8-3.1-2.2 0-4 2.3-4 5.3 0 1.9.7 3.2.7 3.2l-2.7 11.4c-.8 3.3-.1 7.4 0 7.8.1.3.4.3.5.1.2-.3 3.1-3.9 4-7.3.3-1 1.6-6 1.6-6 .8 1.5 3.1 2.8 5.5 2.8 7.3 0 12.4-6.6 12.4-15.2C48 19.6 41.3 14 32.4 14z" fill="#FFFFFF"/>',
    reddit:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#FF4500"/>' +
      '<ellipse cx="32" cy="36" rx="15" ry="11" fill="#FFFFFF"/>' +
      '<circle cx="17" cy="32" r="3.5" fill="#FFFFFF"/><circle cx="47" cy="32" r="3.5" fill="#FFFFFF"/>' +
      '<path d="M32 25l3-9 7 1.5" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="43.5" cy="18" r="2.8" fill="#FFFFFF"/>' +
      '<circle cx="26" cy="34" r="2.4" fill="#FF4500"/><circle cx="38" cy="34" r="2.4" fill="#FF4500"/>' +
      '<path d="M26 40.5c2 1.8 10 1.8 12 0" fill="none" stroke="#FF4500" stroke-width="2.4" stroke-linecap="round"/>',
    discord:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#5865F2"/>' +
      '<path d="M43.5 21.5a26 26 0 0 0-6.5-2l-.8 1.6a23 23 0 0 0-8.4 0L27 19.5a26 26 0 0 0-6.5 2C16.4 27.6 15.3 33.6 15.8 39.5a26 26 0 0 0 7.9 4l1.7-2.7a17 17 0 0 1-2.7-1.3l.7-.5c5.2 2.4 12 2.4 17.2 0l.7.5a17 17 0 0 1-2.7 1.3l1.7 2.7a26 26 0 0 0 7.9-4c.6-6.9-1-12.8-4.7-18z" fill="#FFFFFF"/>' +
      '<circle cx="26.5" cy="32.5" r="2.8" fill="#5865F2"/><circle cx="37.5" cy="32.5" r="2.8" fill="#5865F2"/>',
    twitch:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#9146FF"/>' +
      '<path d="M18 15l-3 6.5V44h8.5v5h5l5-5h6l8.5-8.5V15H18zm26 19l-5 5h-7.5l-5 5v-5H20V19h24v15z" fill="#FFFFFF"/>' +
      '<rect x="28" y="24" width="3.5" height="9" fill="#FFFFFF"/><rect x="36" y="24" width="3.5" height="9" fill="#FFFFFF"/>',
    threads:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#18181B"/>' +
      '<path d="M38.8 30.8c-.4-5.2-3.4-8.1-8.2-8.1-3.3 0-6 1.5-7.4 4.1l3.1 1.8c.9-1.6 2.3-2.4 4.2-2.4 2.7 0 4.3 1.5 4.6 4.1-1.4-.3-2.9-.4-4.5-.3-5.2.3-8.4 3-8.2 7.2.2 3.8 3.2 6.5 7.4 6.5 3.3 0 5.9-1.4 7.4-4 .9-1.6 1.4-3.6 1.6-6.2 2 1 3.3 2.7 3.3 5.1 0 4.8-4.3 8.4-10.3 8.4-6.9 0-11.8-4.7-11.8-12 0-7.4 5-12.5 12-12.5 4.4 0 8 1.7 10.1 4.6l3-2.2C42.3 17.5 37.6 15 32 15c-9.2 0-15.8 6.6-15.8 16 0 9.3 6.4 15.6 15.6 15.6 8.2 0 14-5 14-12 0-4.2-2.4-7.4-7-8.8zm-8.5 9.5c-2.3 0-3.9-1.2-4-3.1-.1-2 1.6-3.3 4.4-3.5 1.3-.1 2.6 0 3.7.2-.4 4.1-1.9 6.4-4.1 6.4z" fill="#FFFFFF"/>',
    viber:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#7360F2"/>' +
      '<path d="M32 14c-10 0-17 6.5-17 16 0 4.7 1.9 8.9 5.2 11.8v6.8l6.2-3.5c1.8.4 3.7.7 5.6.7 10 0 17-6.5 17-15.8S42 14 32 14z" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linejoin="round"/>' +
      '<path d="M25 23c2 6 6.5 10.5 12.5 12.5l2.8-2.8c.5-.5 1.2-.6 1.8-.3 1.4.6 2.9 1 4.4 1.1.7.1 1.2.7 1.2 1.4v3.4c0 .8-.7 1.5-1.5 1.4C33 38.8 24.2 30 23.3 16.8c-.1-.8.6-1.5 1.4-1.5h3.4c.7 0 1.3.5 1.4 1.2.1 1.5.5 3 1.1 4.4.3.6.2 1.3-.3 1.8L25 23z" fill="#FFFFFF" transform="scale(0.68) translate(13,13)"/>',
    line:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#00C300"/>' +
      '<path d="M32 15c-10.2 0-18 6.7-18 15 0 7.4 6.6 13.6 15.4 14.8.6.1 1.4.4 1.6 1 .2.5.1 1.3.1 1.8l-.3 1.6c-.1.5-.4 1.9 1.7 1 2-.9 11.1-6.5 15.1-11.2C49.3 36.6 50 33.4 50 30c0-8.3-7.8-15-18-15z" fill="#FFFFFF"/>' +
      '<text x="32" y="34" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="11" fill="#00C300">LINE</text>',
    wechat:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#07C160"/>' +
      '<ellipse cx="26" cy="27" rx="12" ry="10" fill="#FFFFFF"/>' +
      '<ellipse cx="38" cy="36" rx="10" ry="8.5" fill="#E8FFF2" stroke="#07C160" stroke-width="2"/>' +
      '<circle cx="22" cy="25" r="1.7" fill="#07C160"/><circle cx="30" cy="25" r="1.7" fill="#07C160"/>' +
      '<circle cx="35" cy="35" r="1.5" fill="#07C160"/><circle cx="41" cy="35" r="1.5" fill="#07C160"/>',
    slack:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#4A154B"/>' +
      '<rect x="24" y="14" width="6" height="14" rx="3" fill="#36C5F0"/><rect x="14" y="24" width="14" height="6" rx="3" fill="#E01E5A"/>' +
      '<rect x="34" y="14" width="6" height="14" rx="3" fill="#2EB67D"/><rect x="36" y="24" width="14" height="6" rx="3" fill="#ECB22E"/>' +
      '<rect x="24" y="36" width="6" height="14" rx="3" fill="#E01E5A"/><rect x="14" y="34" width="14" height="6" rx="3" fill="#ECB22E"/>' +
      '<rect x="34" y="36" width="6" height="14" rx="3" fill="#2EB67D"/><rect x="36" y="34" width="14" height="6" rx="3" fill="#36C5F0"/>',
    github:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#181717"/>' +
      '<path d="M32 14c-10 0-18 8.1-18 18 0 8 5.2 14.7 12.3 17.1.9.2 1.2-.4 1.2-.9v-3.1c-5 1.1-6.1-2.4-6.1-2.4-.8-2.1-2-2.6-2-2.6-1.6-1.1.1-1.1.1-1.1 1.8.1 2.8 1.9 2.8 1.9 1.6 2.8 4.2 2 5.3 1.5.2-1.2.6-2 1.1-2.4-4-.5-8.2-2-8.2-8.9 0-2 .7-3.6 1.9-4.9-.2-.5-.8-2.3.2-4.8 0 0 1.5-.5 5 1.9 1.4-.4 3-.6 4.5-.6 1.5 0 3.1.2 4.5.6 3.5-2.4 5-1.9 5-1.9 1 2.5.4 4.3.2 4.8 1.2 1.3 1.9 2.9 1.9 4.9 0 6.9-4.2 8.4-8.2 8.9.6.5 1.2 1.6 1.2 3.3v4.9c0 .5.3 1.1 1.2.9C44.8 46.7 50 40 50 32c0-9.9-8-18-18-18z" fill="#FFFFFF"/>',
    dribbble:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#EA4C89"/>' +
      '<circle cx="32" cy="32" r="16" fill="none" stroke="#FFFFFF" stroke-width="3.2"/>' +
      '<path d="M24 18c5 7 9 16 11 29M17 31c10 0 21-2 29-7M21 44c5-7 14-12 26-10" fill="none" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round"/>',
    behance:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#1769FF"/>' +
      '<text x="32" y="39" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="22" fill="#FFFFFF">Bē</text>' +
      '<rect x="35" y="20" width="11" height="3" rx="1" fill="#FFFFFF"/>',
    medium:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#111827"/>' +
      '<ellipse cx="20" cy="32" rx="8.5" ry="9" fill="#FFFFFF"/>' +
      '<ellipse cx="35" cy="32" rx="4.5" ry="8.4" fill="#FFFFFF"/>' +
      '<ellipse cx="45" cy="32" rx="2.2" ry="7.6" fill="#FFFFFF"/>',
    quora:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#B92B27"/>' +
      '<circle cx="31" cy="30" r="12" fill="none" stroke="#FFFFFF" stroke-width="5.5"/>' +
      '<path d="M33 35l10 11" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>',

    // Tech, Music & Streaming
    spotify:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#1DB954"/>' +
      '<path d="M18 25c9-2.8 20-2.4 28 2.2M20 33c7.5-2.1 16.5-1.7 23.5 2.1M22 40.5c6-1.5 13-1.2 18.5 1.8" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>',
    apple:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#111827"/>' +
      '<path d="M33 20c1.4-1.8 3.6-3 5.7-3.1.3 2.3-.7 4.6-2.1 6.1-1.3 1.5-3.4 2.7-5.5 2.5-.3-2.2.8-4.3 1.9-5.5z" fill="#FFFFFF"/>' +
      '<path d="M44.5 39.2c-.8 1.9-1.8 3.6-3.1 5.1-1.2 1.4-2.6 2.8-4.4 2.8-1.8 0-2.4-1.1-4.6-1.1-2.2 0-2.9 1.1-4.6 1.1-1.8 0-3.2-1.5-4.5-3-2.9-3.5-5-9.8-2.1-14.1 1.4-2.1 3.9-3.5 6.6-3.5 1.8 0 3.4 1.2 4.5 1.2 1.1 0 3.1-1.4 5.2-1.2.9 0 3.5.4 5.1 2.8-4.5 2.5-3.8 8.9 1.9 9.9z" fill="#FFFFFF"/>',
    google:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>' +
      '<path d="M47 32.3c0-1.1-.1-2.2-.3-3.2H32v6.1h8.4c-.4 2-1.5 3.7-3.2 4.8v4h5.2c3-2.8 4.6-6.9 4.6-11.7z" fill="#4285F4"/>' +
      '<path d="M32 47.5c4.3 0 7.9-1.4 10.5-3.9l-5.2-4c-1.4 1-3.2 1.5-5.3 1.5-4.1 0-7.5-2.8-8.8-6.5h-5.3v4.1c2.6 5.2 8 8.8 14.1 8.8z" fill="#34A853"/>' +
      '<path d="M23.2 34.6c-.3-1-.5-2-.5-3.1s.2-2.1.5-3.1v-4.1h-5.3c-1.1 2.2-1.7 4.6-1.7 7.2s.6 5 1.7 7.2l5.3-4.1z" fill="#FBBC05"/>' +
      '<path d="M32 21.9c2.3 0 4.4.8 6.1 2.4l4.5-4.5c-2.8-2.6-6.3-4.2-10.6-4.2-6.1 0-11.5 3.6-14.1 8.8l5.3 4.1c1.3-3.7 4.7-6.6 8.8-6.6z" fill="#EA4335"/>',
    android:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#34A853"/>' +
      '<path d="M23 22l-3-5M41 22l3-5" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round"/>' +
      '<path d="M18 33a14 14 0 0 1 28 0H18z" fill="#FFFFFF"/>' +
      '<circle cx="26" cy="27" r="1.8" fill="#34A853"/><circle cx="38" cy="27" r="1.8" fill="#34A853"/>' +
      '<rect x="18" y="35.5" width="28" height="12" rx="4" fill="#FFFFFF"/>',
    playstation:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#003791"/>' +
      '<path d="M28 16v30l5 1.6V24c0-2 .9-3.2 2.4-2.7 1.7.5 2.4 2.1 2.4 4.1v4.2c4.4 2 7.8 0 7.8-5.7 0-5.4-2.2-7.8-8.2-9.8-2.5-.8-6-1.6-9.4-1.1v3z" fill="#FFFFFF"/>' +
      '<path d="M15 41l10-3.5v4l-5.5 2c-1.8.6-1.5 2 .6 2.5 2.3.6 5.2.3 7.6-.5l21-7.4v4.1L27 49.4c-4.5 1.4-9.5 1.4-12.5-.5-2.8-1.8-2.3-6.6.5-7.9z" fill="#FFFFFF"/>',
    xbox:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#107C10"/>' +
      '<circle cx="32" cy="32" r="17" fill="#FFFFFF"/>' +
      '<path d="M21 21c4.5 3.5 8 7.5 11 11.5C35 28.5 38.5 24.5 43 21M20 43c3.5-5.5 7.5-9.5 12-12.5 4.5 3 8.5 7 12 12.5" fill="none" stroke="#107C10" stroke-width="4.2" stroke-linecap="round"/>',
    steam:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#171A21"/>' +
      '<circle cx="40" cy="24" r="9" fill="none" stroke="#FFFFFF" stroke-width="3.6"/>' +
      '<circle cx="40" cy="24" r="4" fill="#FFFFFF"/>' +
      '<circle cx="24" cy="40" r="7" fill="none" stroke="#FFFFFF" stroke-width="3.4"/>' +
      '<path d="M14 34l10 6 12-12" fill="none" stroke="#FFFFFF" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>',
    netflix:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#141414"/>' +
      '<rect x="20" y="14" width="6.5" height="36" fill="#B20710"/>' +
      '<rect x="37.5" y="14" width="6.5" height="36" fill="#B20710"/>' +
      '<polygon points="20,14 26.5,14 44,50 37.5,50" fill="#E50914"/>',
    soundcloud:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#FF5500"/>' +
      '<path d="M31 24a10 10 0 0 1 18.8 4.4A6.5 6.5 0 0 1 48 41H31V24z" fill="#FFFFFF"/>' +
      '<rect x="14" y="31" width="3" height="10" rx="1.5" fill="#FFFFFF"/>' +
      '<rect x="19.5" y="28" width="3" height="13" rx="1.5" fill="#FFFFFF"/>' +
      '<rect x="25" y="25" width="3" height="16" rx="1.5" fill="#FFFFFF"/>',
    vimeo:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#1AB7EA"/>' +
      '<path d="M47.5 23.2c-.2 4.6-3.4 10.9-9.7 18.9C31.3 50.4 25.8 54.5 21.4 54.5c-2.7 0-5-2.5-6.9-7.5l-3.8-13.9c-1.4-5-2.9-7.5-4.5-7.5-.3 0-1.6.8-3.8 2.3L0 24.9c2.5-2.2 4.9-4.4 7.3-6.5 3.3-2.9 5.8-4.4 7.4-4.5 3.9-.4 6.3 2.3 7.2 8 1 6.2 1.7 10 2 11.5 1.1 5.1 2.4 7.6 3.7 7.6 1 0 2.6-1.6 4.7-4.9 2.1-3.3 3.2-5.8 3.3-7.5.3-2.8-.8-4.3-3.3-4.3-1.2 0-2.4.3-3.7.8 2.5-8 7.2-11.9 14.1-11.6 5.1.2 7.5 3.5 7.2 9.7z" fill="#FFFFFF" transform="translate(8,8) scale(0.8)"/>',
    zoom:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#2D8CFF"/>' +
      '<rect x="14" y="21" width="24" height="22" rx="5" fill="#FFFFFF"/>' +
      '<polygon points="40,27 50,21 50,43 40,37" fill="#FFFFFF"/>',
    dropbox:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#0061FF"/>' +
      '<polygon points="23,16 32,22 23,28 14,22" fill="#FFFFFF"/>' +
      '<polygon points="41,16 50,22 41,28 32,22" fill="#FFFFFF"/>' +
      '<polygon points="23,29 32,35 23,41 14,35" fill="#FFFFFF"/>' +
      '<polygon points="41,29 50,35 41,41 32,35" fill="#FFFFFF"/>' +
      '<polygon points="23,43 32,37 41,43 32,49" fill="#FFFFFF"/>',
    microsoft:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="2"/>' +
      '<rect x="15" y="15" width="15" height="15" rx="2" fill="#F25022"/>' +
      '<rect x="34" y="15" width="15" height="15" rx="2" fill="#7FBA00"/>' +
      '<rect x="15" y="34" width="15" height="15" rx="2" fill="#00A4EF"/>' +
      '<rect x="34" y="34" width="15" height="15" rx="2" fill="#FFB900"/>',
    googlechrome:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>' +
      '<circle cx="32" cy="32" r="18" fill="#FBBC05"/>' +
      '<path d="M16 24a18 18 0 0 1 32 0H32l-8 12z" fill="#EA4335"/>' +
      '<path d="M16 24a18 18 0 0 0 16 26l8-12-16-2z" fill="#34A853"/>' +
      '<circle cx="32" cy="32" r="8.5" fill="#FFFFFF"/>' +
      '<circle cx="32" cy="32" r="6" fill="#4285F4"/>',
    notion:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#18181B"/>' +
      '<rect x="16" y="15" width="32" height="34" rx="4" fill="#FFFFFF"/>' +
      '<text x="32" y="40" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="24" fill="#18181B">N</text>',
    figma:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#1E1E2E"/>' +
      '<path d="M24 14h8v12h-8a6 6 0 0 1 0-12z" fill="#F24E1E"/>' +
      '<path d="M32 14h8a6 6 0 0 1 0 12h-8V14z" fill="#FF7262"/>' +
      '<path d="M24 26h8v12h-8a6 6 0 0 1 0-12z" fill="#A259FF"/>' +
      '<circle cx="38" cy="32" r="6" fill="#1ABCFE"/>' +
      '<path d="M24 38h8v6a6 6 0 0 1-12 0 6 6 0 0 1 4-6z" fill="#0ACF83"/>',
    canva:
      '<defs><linearGradient id="cv-g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#00C4CC"/><stop offset="100%" stop-color="#7D2AE8"/></linearGradient></defs>' +
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="url(#cv-g)"/>' +
      '<path d="M40 23c-2.5-2.5-6.2-3.3-9.5-2.1-5.8 2.1-9.5 8.9-7.8 15.2 1.4 5.2 6.7 8 12.1 6.5 2.7-.8 4.8-2.4 6.2-4.5" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/>',
    wordpress:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#21759B"/>' +
      '<circle cx="32" cy="32" r="17" fill="none" stroke="#FFFFFF" stroke-width="3"/>' +
      '<path d="M19 25l8 19 5-14 5 14 8-19" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
    shazam:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#0088FF"/>' +
      '<path d="M25 22a8 8 0 0 1 11 0l2 2a8 8 0 0 1 0 11l-4 4M39 42a8 8 0 0 1-11 0l-2-2a8 8 0 0 1 0-11l4-4" fill="none" stroke="#FFFFFF" stroke-width="4.2" stroke-linecap="round"/>',

    // Payments, Shopping & Travel
    paypal:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#003087"/>' +
      '<path d="M24 16h11c5 0 8 2.7 7.2 7.5-.9 5.5-5 8.5-10.3 8.5h-4.5l-2 11H19l5-27z" fill="#FFFFFF"/>' +
      '<path d="M29 24h9.5c4.5 0 7.2 2.4 6.5 6.8-.8 5-4.5 7.7-9.2 7.7h-4l-1.8 10h-5.8l4.8-24.5z" fill="#009CDE" opacity="0.9"/>',
    stripe:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#635BFF"/>' +
      '<path d="M30.4 25.7c0-1.6 1.3-2.2 3.4-2.2 3 0 6.8.9 9.8 2.6v-8.8c-3.3-1.3-6.5-1.8-9.8-1.8-8 0-13.3 4.2-13.3 11.2 0 10.9 15 9.2 15 13.9 0 1.9-1.6 2.5-3.9 2.5-3.4 0-7.7-1.4-11.1-3.3v8.9c3.8 1.6 7.6 2.3 11.1 2.3 8.2 0 13.8-4 13.8-11.2-.1-11.8-15-9.7-15-14.1z" fill="#FFFFFF" transform="translate(2,1) scale(0.92)"/>',
    visa:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#1A1F71"/>' +
      '<text x="32" y="38" text-anchor="middle" font-family="Arial,sans-serif" font-style="italic" font-weight="900" font-size="18" letter-spacing="0.5" fill="#FFFFFF">VISA</text>' +
      '<rect x="13" y="43" width="38" height="3.5" rx="1.5" fill="#F7B600"/>',
    mastercard:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#1E293B"/>' +
      '<circle cx="25" cy="32" r="12" fill="#EB001B"/>' +
      '<circle cx="39" cy="32" r="12" fill="#F79E1B" opacity="0.9"/>',
    bitcoin:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#F7931A"/>' +
      '<path d="M27 16v4m8-4v4m-8 24v4m8-4v4M22 20h13c3.5 0 6 2 6 5.2 0 2.5-1.5 4.2-3.8 4.8 3 .7 4.8 2.6 4.8 5.6 0 3.7-2.8 6.4-7 6.4H22V20zm5 4.5v5.5h6.5c1.9 0 3.1-1 3.1-2.8 0-1.7-1.2-2.7-3.1-2.7H27zm0 9.5v6h7.2c2.2 0 3.5-1.1 3.5-3s-1.3-3-3.5-3H27z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>',
    ethereum:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#3C3C3D"/>' +
      '<polygon points="32,13 44,32 32,39 20,32" fill="#FFFFFF"/>' +
      '<polygon points="32,42 44,35 32,51 20,35" fill="#CBD5E1"/>',
    googlepay:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>' +
      '<g transform="translate(11,22) scale(0.32)">' +
      '<path d="M47 32.3c0-1.1-.1-2.2-.3-3.2H32v6.1h8.4c-.4 2-1.5 3.7-3.2 4.8v4h5.2c3-2.8 4.6-6.9 4.6-11.7z" fill="#4285F4"/>' +
      '<path d="M32 47.5c4.3 0 7.9-1.4 10.5-3.9l-5.2-4c-1.4 1-3.2 1.5-5.3 1.5-4.1 0-7.5-2.8-8.8-6.5h-5.3v4.1c2.6 5.2 8 8.8 14.1 8.8z" fill="#34A853"/>' +
      '<path d="M23.2 34.6c-.3-1-.5-2-.5-3.1s.2-2.1.5-3.1v-4.1h-5.3c-1.1 2.2-1.7 4.6-1.7 7.2s.6 5 1.7 7.2l5.3-4.1z" fill="#FBBC05"/>' +
      '<path d="M32 21.9c2.3 0 4.4.8 6.1 2.4l4.5-4.5c-2.8-2.6-6.3-4.2-10.6-4.2-6.1 0-11.5 3.6-14.1 8.8l5.3 4.1c1.3-3.7 4.7-6.6 8.8-6.6z" fill="#EA4335"/>' +
      '</g>' +
      '<text x="41" y="37" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="14" fill="#3C4043">Pay</text>',
    applepay:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#111827"/>' +
      '<g transform="translate(9,20) scale(0.45)">' +
      '<path d="M33 20c1.4-1.8 3.6-3 5.7-3.1.3 2.3-.7 4.6-2.1 6.1-1.3 1.5-3.4 2.7-5.5 2.5-.3-2.2.8-4.3 1.9-5.5z" fill="#FFFFFF"/>' +
      '<path d="M44.5 39.2c-.8 1.9-1.8 3.6-3.1 5.1-1.2 1.4-2.6 2.8-4.4 2.8-1.8 0-2.4-1.1-4.6-1.1-2.2 0-2.9 1.1-4.6 1.1-1.8 0-3.2-1.5-4.5-3-2.9-3.5-5-9.8-2.1-14.1 1.4-2.1 3.9-3.5 6.6-3.5 1.8 0 3.4 1.2 4.5 1.2 1.1 0 3.1-1.4 5.2-1.2.9 0 3.5.4 5.1 2.8-4.5 2.5-3.8 8.9 1.9 9.9z" fill="#FFFFFF"/>' +
      '</g>' +
      '<text x="41" y="37.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="14" fill="#FFFFFF">Pay</text>',
    amazon:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#232F3E"/>' +
      '<text x="32" y="36" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="28" fill="#FFFFFF">a</text>' +
      '<path d="M17 42c9 6 21 6 30 0" fill="none" stroke="#FF9900" stroke-width="3.6" stroke-linecap="round"/>' +
      '<path d="M43 39l5 1-2 5" fill="none" stroke="#FF9900" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    shopify:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#7AB55C"/>' +
      '<path d="M22 22h20l3 24H19l3-24z" fill="#FFFFFF"/>' +
      '<path d="M26 22v-3a6 6 0 0 1 12 0v3" fill="none" stroke="#FFFFFF" stroke-width="3.2"/>' +
      '<text x="32" y="40" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="16" fill="#5E8E3E">S</text>',
    airbnb:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#FF5A5F"/>' +
      '<path d="M32 16c-5 9-12 19-12 25a12 12 0 0 0 24 0c0-6-7-16-12-25z" fill="none" stroke="#FFFFFF" stroke-width="3.6" stroke-linejoin="round"/>' +
      '<circle cx="32" cy="39" r="4" fill="#FFFFFF"/>',
    uber:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#0F172A"/>' +
      '<text x="32" y="38" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="17" fill="#FFFFFF">Uber</text>',
    starbucks:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#00704A"/>' +
      '<circle cx="32" cy="32" r="17" fill="none" stroke="#FFFFFF" stroke-width="3"/>' +
      '<polygon points="32,19 35.5,27.5 44.5,28 37.5,33.8 39.8,42.5 32,37.8 24.2,42.5 26.5,33.8 19.5,28 28.5,27.5" fill="#FFFFFF"/>',
    mcdonalds:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#DA291C"/>' +
      '<path d="M16 46c0-18 4-28 8-28s6 12 8 22c2-10 4-22 8-22s8 10 8 28" fill="none" stroke="#FFC72C" stroke-width="4.8" stroke-linecap="round"/>',
    burgerking:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#F5EBDC" stroke="#E2D5C0" stroke-width="2"/>' +
      '<path d="M16 25c0-6 7-9 16-9s16 3 16 9H16z" fill="#F58220"/>' +
      '<text x="32" y="38" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="14" fill="#D62300">BK</text>' +
      '<path d="M16 42h32c0 4.5-7 7-16 7s-16-2.5-16-7z" fill="#F58220"/>',
    ups:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#351C15"/>' +
      '<path d="M17 16c8-3 22-3 30 0v18c0 9-8 14-15 17-7-3-15-8-15-17V16z" fill="none" stroke="#FFB500" stroke-width="3.2"/>' +
      '<text x="32" y="36" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="14" fill="#FFB500">ups</text>',
    dhl:
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#FFCC00"/>' +
      '<text x="32" y="37" text-anchor="middle" font-family="Arial,sans-serif" font-style="italic" font-weight="900" font-size="17" fill="#D40511">DHL</text>' +
      '<rect x="12" y="42" width="40" height="3" fill="#D40511"/>',
  };

  function encodeSvgBase64(svgStr) {
    return "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgStr)));
  }

  function createBrandLogoDataUri(brand) {
    const body =
      BRAND_SVG_BODY[brand.slug] ||
      '<rect x="2" y="2" width="60" height="60" rx="16" fill="#' +
        brand.color +
        '"/>' +
        '<text x="32" y="40" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="22" fill="#FFFFFF">' +
        brand.name.slice(0, 2).toUpperCase() +
        "</text>";
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">' + body + "</svg>";
    return encodeSvgBase64(svg);
  }

  function createBadgedSvgLogoDataUri(brand) {
    const innerBody = BRAND_SVG_BODY[brand.slug];
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80">' +
      '<rect x="2" y="2" width="76" height="76" rx="18" fill="#ffffff" stroke="#e2e8f0" stroke-width="2.5"/>' +
      '<g transform="translate(8,8)">' +
      (innerBody || "") +
      "</g></svg>";
    return encodeSvgBase64(svg);
  }

  // Flat lookup for quick-select strip slugs
  const LOGO_BY_SLUG = {};
  LOGO_GROUPS.forEach((g) => {
    g.items.forEach((it) => {
      if (it.slug) LOGO_BY_SLUG[it.slug] = it;
    });
  });

  // Barcode Samples
  const BARCODE_SAMPLES = {
    CODE128: "QUICK-QR-2026",
    EAN13: "5901234123457",
    EAN8: "96385074",
    UPC: "012345678905",
    CODE39: "INV-2026",
    ITF14: "10012345678902",
    MSI: "1234567890",
    pharmacode: "1234",
  };

  // State Initialization
  const formData = {};
  Object.keys(QR_TYPES).forEach((k) => { formData[k] = { ...QR_TYPES[k].defaults }; });

  const state = {
    appMode: "qr",
    category: "url",
    qrMode: "classic",
    subTab: "templates",
    templateId: "none",
    frameId: "none",
    frameText: "SCAN ME",
    frameColor: "#F97316",
    fgColor: "#18181B",
    bgColor: "#FFFFFF",
    useGradient: true,
    gradStart: "#C2410C",
    gradEnd: "#9A3412",
    gradType: "linear",
    gradAngle: 135,
    dotStyle: "rounded",
    cornerSquareStyle: "extra-rounded",
    cornerDotStyle: "dot",
    ecc: "M",
    logoId: null,
    logoAsset: null,
    logoRawUrl: null,
    logoFinalUrl: null,
    logoFileName: "",
    logoSize: 0.30,
    logoBadge: true,
    size: 1000,
  };

  const barcodeState = {
    format: "CODE128",
    value: "QUICK-QR-2026",
    width: 2,
    height: 100,
    margin: 14,
    lineColor: "#18181B",
    bgColor: "#FFFFFF",
    displayValue: true,
    isValid: true,
    exportFormat: "png",
  };

  const els = {
    modePills: document.querySelectorAll("[data-app-mode]"),
    qrStudioSection: document.getElementById("studio"),
    barcodeStudioSection: document.getElementById("barcode-studio"),
    typeCards: document.querySelectorAll(".type-card"),
    activeTypeLabel: document.getElementById("active-type-label"),
    formContainer: document.getElementById("dynamic-form-container"),
    validationBanner: document.getElementById("validation-banner"),
    validationText: document.getElementById("validation-text"),
    qrModeCards: document.querySelectorAll("[data-qr-mode]"),
    subTabBtns: document.querySelectorAll("[data-subtab]"),
    subTabPanels: document.querySelectorAll(".subtab-panel"),
    quickTemplatesStrip: document.getElementById("quick-templates-strip"),
    quickFramesStrip: document.getElementById("quick-frames-strip"),
    allTemplatesGrid: document.getElementById("all-templates-grid"),
    allFramesGrid: document.getElementById("all-frames-grid"),
    tplFilterBtns: document.querySelectorAll("[data-tpl-filter]"),
    frameTextInput: document.getElementById("input-frame-text"),
    frameColorInput: document.getElementById("input-frame-color"),
    frameColorHex: document.getElementById("frame-color-hex"),
    qrFrameWrapper: document.getElementById("qr-frame-wrapper"),
    qrFrameTop: document.getElementById("qr-frame-top"),
    qrFrameBottom: document.getElementById("qr-frame-bottom"),
    resetStyleBtn: document.getElementById("reset-style-btn"),
    presetBtns: document.querySelectorAll("[data-preset]"),
    toggleGradient: document.getElementById("toggle-gradient"),
    fgSolidWrap: document.getElementById("fg-solid-wrap"),
    gradStartWrap: document.getElementById("grad-start-wrap"),
    gradEndWrap: document.getElementById("grad-end-wrap"),
    gradOptionsWrap: document.getElementById("grad-options-wrap"),
    gradAngleWrap: document.getElementById("grad-angle-wrap"),
    fgColor: document.getElementById("input-fg-color"),
    fgHex: document.getElementById("fg-hex"),
    gradStart: document.getElementById("input-grad-start"),
    gradStartHex: document.getElementById("grad-start-hex"),
    gradEnd: document.getElementById("input-grad-end"),
    gradEndHex: document.getElementById("grad-end-hex"),
    bgColor: document.getElementById("input-bg-color"),
    bgHex: document.getElementById("bg-hex"),
    gradTypeBtns: document.querySelectorAll("[data-grad-type]"),
    gradAngle: document.getElementById("input-grad-angle"),
    gradAngleVal: document.getElementById("grad-angle-val"),
    dotBtns: document.querySelectorAll("[data-dot]"),
    cornerSquareBtns: document.querySelectorAll("[data-corner-square]"),
    cornerDotBtns: document.querySelectorAll("[data-corner-dot]"),
    eccBtns: document.querySelectorAll("[data-ecc]"),
    toggleLogoBadge: document.getElementById("toggle-logo-badge"),
    logoDropzone: document.getElementById("logo-dropzone"),
    logoInput: document.getElementById("input-logo"),
    logoPreviewState: document.getElementById("logo-preview-state"),
    logoThumb: document.getElementById("logo-thumb"),
    logoFilename: document.getElementById("logo-filename"),
    logoSize: document.getElementById("input-logo-size"),
    logoSizeVal: document.getElementById("logo-size-val"),
    removeLogoBtn: document.getElementById("remove-logo-btn"),
    logoQuickStrip: document.getElementById("logo-quick-strip"),
    logotypesSearch: document.getElementById("logotypes-search"),
    logotypesAccordions: document.getElementById("logotypes-accordions"),
    logotypesApplyBtn: document.getElementById("logotypes-apply-btn"),
    qrContainer: document.getElementById("qr-canvas-container"),
    qrOverlay: document.getElementById("qr-invalid-overlay"),
    qrOverlayMsg: document.getElementById("qr-overlay-msg"),
    previewMeta: document.getElementById("preview-meta"),
    scannabilityBanner: document.getElementById("scannability-banner"),
    scannabilityBannerText: document.getElementById("scannability-banner-text"),
    qrExportFormat: document.getElementById("qr-export-format"),
    qrExportSize: document.getElementById("qr-export-size"),
    qrPrimaryDownload: document.getElementById("qr-primary-download"),
    // Barcode Maker elements
    bcFormat: document.getElementById("barcode-format"),
    bcValue: document.getElementById("barcode-value"),
    bcSampleBtn: document.getElementById("barcode-sample-btn"),
    bcStatusBanner: document.getElementById("barcode-status-banner"),
    bcStatusText: document.getElementById("barcode-status-text"),
    bcWidth: document.getElementById("barcode-width"),
    bcWidthVal: document.getElementById("barcode-width-val"),
    bcHeight: document.getElementById("barcode-height"),
    bcHeightVal: document.getElementById("barcode-height-val"),
    bcMargin: document.getElementById("barcode-margin"),
    bcMarginVal: document.getElementById("barcode-margin-val"),
    bcLineColor: document.getElementById("barcode-line-color"),
    bcLineHex: document.getElementById("barcode-line-hex"),
    bcBgColor: document.getElementById("barcode-bg-color"),
    bcBgHex: document.getElementById("barcode-bg-hex"),
    bcDisplayText: document.getElementById("barcode-display-text"),
    bcSvg: document.getElementById("barcode-svg"),
    bcMeta: document.getElementById("barcode-meta"),
    bcBadge: document.getElementById("barcode-badge"),
    bcOverlay: document.getElementById("barcode-invalid-overlay"),
    bcOverlayMsg: document.getElementById("barcode-overlay-msg"),
    bcFormatPills: document.querySelectorAll(".bc-format-pill"),
    bcPrimaryDownload: document.getElementById("barcode-primary-download"),
    bcDlFmtLabel: document.getElementById("barcode-dl-fmt-label"),
  };

  let qrInstance = null;
  let lastValidPayload = "https://quickqr.app/";

  // Wrap built-in brand logo or custom uploaded image inside a white rounded badge
  function buildBadgedImageUrl(rawUrl, withBadge) {
    return new Promise((resolve) => {
      if (!rawUrl) {
        resolve(rawUrl);
        return;
      }
      if (state.logoAsset && state.logoAsset.slug) {
        resolve(withBadge ? createBadgedSvgLogoDataUri(state.logoAsset) : createBrandLogoDataUri(state.logoAsset));
        return;
      }
      if (!withBadge) {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        const r = 44;
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.arcTo(size, 0, size, size, r);
        ctx.arcTo(size, size, 0, size, r);
        ctx.arcTo(0, size, 0, 0, r);
        ctx.arcTo(0, 0, size, 0, r);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 4;
        ctx.stroke();

        const pad = 24;
        const avail = size - pad * 2;
        const scale = Math.min(avail / img.width, avail / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    });
  }

  async function refreshLogoOutput() {
    if (!state.logoRawUrl) {
      state.logoFinalUrl = null;
      renderQr();
      return;
    }
    state.logoFinalUrl = await buildBadgedImageUrl(state.logoRawUrl, state.logoBadge);
    renderQr();
  }

  // Miniature SVG Thumbnail for Templates
  function createTemplateMiniSvg(tpl) {
    const c1 = tpl.useGradient ? tpl.gradStart : tpl.fgColor;
    const c2 = tpl.useGradient ? tpl.gradEnd : tpl.fgColor;
    const rx = tpl.dotStyle === "dots" ? "4" : tpl.dotStyle === "square" ? "0" : "1.8";
    const eyeRx = tpl.cornerSquareStyle === "dot" ? "6" : tpl.cornerSquareStyle === "square" ? "0" : "3";
    const gradId = "g-" + tpl.id;
    return (
      '<svg viewBox="0 0 40 40" width="44" height="44" style="background:' + tpl.bgColor + '">' +
      '<defs><linearGradient id="' + gradId + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="' + c1 + '"/><stop offset="100%" stop-color="' + c2 + '"/></linearGradient></defs>' +
      '<rect x="4" y="4" width="11" height="11" rx="' + eyeRx + '" fill="none" stroke="url(#' + gradId + ')" stroke-width="2.4"/>' +
      '<rect x="7.5" y="7.5" width="4" height="4" rx="' + rx + '" fill="url(#' + gradId + ')"/>' +
      '<rect x="25" y="4" width="11" height="11" rx="' + eyeRx + '" fill="none" stroke="url(#' + gradId + ')" stroke-width="2.4"/>' +
      '<rect x="28.5" y="7.5" width="4" height="4" rx="' + rx + '" fill="url(#' + gradId + ')"/>' +
      '<rect x="4" y="25" width="11" height="11" rx="' + eyeRx + '" fill="none" stroke="url(#' + gradId + ')" stroke-width="2.4"/>' +
      '<rect x="7.5" y="28.5" width="4" height="4" rx="' + rx + '" fill="url(#' + gradId + ')"/>' +
      '<rect x="18" y="18" width="4.5" height="4.5" rx="' + rx + '" fill="url(#' + gradId + ')"/>' +
      '<rect x="25" y="18" width="4.5" height="4.5" rx="' + rx + '" fill="url(#' + gradId + ')"/>' +
      '<rect x="18" y="25" width="4.5" height="4.5" rx="' + rx + '" fill="url(#' + gradId + ')"/>' +
      '<rect x="26" y="26" width="8" height="8" rx="' + rx + '" fill="url(#' + gradId + ')"/>' +
      "</svg>"
    );
  }

  // Miniature SVG Thumbnail for Frames
  function createFrameMiniSvg(frame) {
    const col = frame.color || "#F97316";
    if (frame.style === "none") {
      return '<svg viewBox="0 0 40 40" width="44" height="44"><rect x="7" y="7" width="26" height="26" rx="3" fill="none" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="3 2"/><rect x="12" y="12" width="16" height="16" rx="2" fill="#e2e8f0"/></svg>';
    }
    const topBar = frame.style === "scan-top" || frame.style === "phone" ? '<rect x="7" y="4" width="26" height="6" rx="2" fill="' + col + '"/>' : "";
    const botBar = frame.style === "scan-bottom" || frame.style === "badge" || frame.style === "pill-bottom" || frame.style === "polaroid" ? '<rect x="7" y="30" width="26" height="6" rx="2" fill="' + col + '"/>' : "";
    const qrY = frame.style === "scan-top" || frame.style === "phone" ? "13" : "7";
    return (
      '<svg viewBox="0 0 40 40" width="44" height="44">' +
      '<rect x="4" y="2" width="32" height="36" rx="4" fill="#fff" stroke="' + col + '" stroke-width="2"/>' +
      topBar +
      '<rect x="11" y="' + qrY + '" width="18" height="18" rx="2" fill="#cbd5e1"/>' +
      botBar +
      "</svg>"
    );
  }

  function applyTemplate(tpl) {
    state.templateId = tpl.id;
    state.fgColor = tpl.fgColor;
    state.bgColor = tpl.bgColor;
    state.useGradient = tpl.useGradient;
    state.gradStart = tpl.gradStart;
    state.gradEnd = tpl.gradEnd;
    state.gradType = tpl.gradType;
    state.gradAngle = tpl.gradAngle;
    state.dotStyle = tpl.dotStyle;
    state.cornerSquareStyle = tpl.cornerSquareStyle;
    state.cornerDotStyle = tpl.cornerDotStyle;

    const frame = FRAMES.find((f) => f.id === tpl.frameId) || FRAMES[0];
    state.frameId = frame.id;
    state.frameText = frame.text;
    state.frameColor = frame.color;

    syncAllStyleUI();
    renderQr();
  }

  function applyFrame(frame) {
    state.frameId = frame.id;
    state.frameText = frame.text;
    state.frameColor = frame.color;
    syncAllStyleUI();
    renderQr();
  }

  function renderTemplatesUI(filterCat = "all") {
    // 7 Quick Templates + "+50 More" button
    els.quickTemplatesStrip.innerHTML = "";
    TEMPLATES.slice(0, 7).forEach((tpl) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "thumb-tile" + (state.templateId === tpl.id ? " active" : "");
      btn.dataset.templateId = tpl.id;
      btn.innerHTML = '<span class="mini-svg-box">' + createTemplateMiniSvg(tpl) + '</span><span class="tile-label">' + tpl.name + "</span>";
      btn.addEventListener("click", () => applyTemplate(tpl));
      els.quickTemplatesStrip.appendChild(btn);
    });

    const moreTplBtn = document.createElement("button");
    moreTplBtn.type = "button";
    moreTplBtn.id = "open-templates-modal-btn";
    moreTplBtn.className = "thumb-tile more-tile";
    moreTplBtn.innerHTML = "<span>+50 More</span>";
    moreTplBtn.addEventListener("click", () => openModal("templates-modal"));
    els.quickTemplatesStrip.appendChild(moreTplBtn);

    // Full 56+ Templates Grid inside Modal
    els.allTemplatesGrid.innerHTML = "";
    TEMPLATES.filter((t) => filterCat === "all" || t.cat === filterCat).forEach((tpl) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "thumb-tile" + (state.templateId === tpl.id ? " active" : "");
      btn.dataset.modalTemplateId = tpl.id;
      btn.innerHTML = '<span class="mini-svg-box">' + createTemplateMiniSvg(tpl) + '</span><span class="tile-label">' + tpl.name + "</span>";
      btn.addEventListener("click", () => {
        applyTemplate(tpl);
        closeModal("templates-modal");
      });
      els.allTemplatesGrid.appendChild(btn);
    });
  }

  function renderFramesUI() {
    els.quickFramesStrip.innerHTML = "";
    FRAMES.slice(0, 6).forEach((frame) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "thumb-tile" + (state.frameId === frame.id ? " active" : "");
      btn.dataset.frameId = frame.id;
      btn.innerHTML = '<span class="mini-svg-box">' + createFrameMiniSvg(frame) + '</span><span class="tile-label">' + frame.name + "</span>";
      btn.addEventListener("click", () => applyFrame(frame));
      els.quickFramesStrip.appendChild(btn);
    });

    const moreFrameBtn = document.createElement("button");
    moreFrameBtn.type = "button";
    moreFrameBtn.id = "open-frames-modal-btn";
    moreFrameBtn.className = "thumb-tile more-tile";
    moreFrameBtn.innerHTML = "<span>+More</span>";
    moreFrameBtn.addEventListener("click", () => openModal("frames-modal"));
    els.quickFramesStrip.appendChild(moreFrameBtn);

    els.allFramesGrid.innerHTML = "";
    FRAMES.forEach((frame) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "thumb-tile" + (state.frameId === frame.id ? " active" : "");
      btn.dataset.modalFrameId = frame.id;
      btn.innerHTML = '<span class="mini-svg-box">' + createFrameMiniSvg(frame) + '</span><span class="tile-label">' + frame.name + "</span>";
      btn.addEventListener("click", () => {
        applyFrame(frame);
        closeModal("frames-modal");
      });
      els.allFramesGrid.appendChild(btn);
    });
  }

  // ---- Logo QR Studio: upload, quick-strip, and Logotypes modal ----

  function updateLogoPreviewUI() {
    if (state.logoRawUrl) {
      els.logoThumb.src = state.logoRawUrl;
      els.logoFilename.textContent = state.logoFileName || "logo";
      els.logoPreviewState.hidden = false;
    } else {
      els.logoPreviewState.hidden = true;
    }
  }

  function clearLogo() {
    state.logoId = null;
    state.logoAsset = null;
    state.logoRawUrl = null;
    state.logoFinalUrl = null;
    state.logoFileName = "";
    if (els.logoInput) els.logoInput.value = "";
    updateLogoPreviewUI();
    renderLogoQuickStrip();
    renderQr();
  }

  function applyBuiltinLogo(item) {
    const key = "brand:" + item.slug;
    state.logoId = key;
    state.logoAsset = item;
    state.logoRawUrl = createBrandLogoDataUri(item);
    state.logoFileName = item.name + " (Built-in)";
    updateLogoPreviewUI();
    if (state.ecc !== "H") state.ecc = "H";
    syncAllStyleUI();
    renderLogoQuickStrip();
    refreshLogoOutput();
  }

  function buildLogoTile(item, tileClass, imgSize) {
    const key = "brand:" + item.slug;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = tileClass + (state.logoId === key ? " active" : "");
    btn.dataset.logoKey = key;

    const img = document.createElement("img");
    img.className = "logo-grid-img";
    img.src = createBrandLogoDataUri(item);
    img.alt = item.name;
    img.width = imgSize || 36;
    img.height = imgSize || 36;

    const label = document.createElement("span");
    label.textContent = item.name;

    btn.appendChild(img);
    btn.appendChild(label);
    return btn;
  }

  function renderLogoQuickStrip() {
    const strip = els.logoQuickStrip;
    if (!strip) return;
    strip.innerHTML = "";

    const none = document.createElement("button");
    none.type = "button";
    none.className = "logo-quick-tile" + (state.logoRawUrl ? "" : " active");
    none.dataset.logoKey = "none";
    none.innerHTML = '<span class="q-mark">&#10005;</span><span>None</span>';
    none.addEventListener("click", clearLogo);
    strip.appendChild(none);

    for (const slug of QUICK_LOGOS) {
      const item = LOGO_BY_SLUG[slug];
      if (!item) continue;
      const tile = buildLogoTile(item, "logo-quick-tile", 36);
      tile.addEventListener("click", () => applyBuiltinLogo(item));
      strip.appendChild(tile);
    }

    const more = document.createElement("button");
    more.type = "button";
    more.className = "logo-quick-tile more-tile";
    more.innerHTML = '<span class="q-mark">+60</span><span>More</span>';
    more.addEventListener("click", openLogotypesModal);
    strip.appendChild(more);
  }

  let modalSelectedLogo = null;

  function highlightModalSelection() {
    const host = els.logotypesAccordions;
    if (!host) return;
    host.querySelectorAll(".logo-grid-item").forEach((t) => {
      t.classList.toggle("active", t.dataset.logoKey === modalSelectedLogo);
    });
  }

  function renderLogotypesModalList(searchTerm) {
    const host = els.logotypesAccordions;
    if (!host) return;
    host.innerHTML = "";
    const q = String(searchTerm || "").trim().toLowerCase();
    let totalShown = 0;

    for (const group of LOGO_GROUPS) {
      const items = q
        ? group.items.filter((it) => it.name.toLowerCase().includes(q) || it.slug.toLowerCase().includes(q))
        : group.items;

      if (items.length === 0) continue;
      totalShown += items.length;

      const acc = document.createElement("div");
      acc.className = "logo-accordion logo-category-section open";

      const head = document.createElement("button");
      head.type = "button";
      head.className = "logo-accordion-head";
      head.innerHTML =
        '<span class="acc-left">' + group.title + "</span>" +
        '<span class="acc-count">' + items.length + "</span>" +
        '<svg class="acc-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
      head.addEventListener("click", () => acc.classList.toggle("open"));

      const panel = document.createElement("div");
      panel.className = "logo-accordion-panel";

      for (const item of items) {
        const tile = buildLogoTile(item, "brand-tile logo-grid-item", 40);
        tile.classList.toggle("active", tile.dataset.logoKey === modalSelectedLogo);
        tile.addEventListener("click", () => {
          modalSelectedLogo = tile.dataset.logoKey;
          highlightModalSelection();
        });
        panel.appendChild(tile);
      }

      acc.appendChild(head);
      acc.appendChild(panel);
      host.appendChild(acc);
    }

    if (totalShown === 0) {
      const empty = document.createElement("div");
      empty.className = "logo-empty-search";
      empty.textContent = 'No logos match "' + searchTerm + '".';
      host.appendChild(empty);
    }
  }

  function openLogotypesModal() {
    modalSelectedLogo = state.logoId;
    if (els.logotypesSearch) els.logotypesSearch.value = "";
    renderLogotypesModalList("");
    openModal("logotypes-modal");
  }

  if (els.logotypesSearch) {
    els.logotypesSearch.addEventListener("input", () => {
      renderLogotypesModalList(els.logotypesSearch.value);
    });
  }

  function openModal(id) {
    const m = document.getElementById(id);
    if (m) {
      m.hidden = false;
      document.body.classList.add("modal-open");
    }
  }

  function closeModal(id) {
    const m = document.getElementById(id);
    if (m) m.hidden = true;
    const anyOpen = Array.from(document.querySelectorAll(".studio-modal")).some((el) => !el.hidden);
    if (!anyOpen) document.body.classList.remove("modal-open");
  }

  function renderCategoryForm() {
    const schema = QR_TYPES[state.category];
    const values = formData[state.category];
    els.activeTypeLabel.textContent = schema.label;
    els.formContainer.innerHTML = "";

    const grid = document.createElement("div");
    grid.className = "field-grid-2";

    schema.fields.forEach((field) => {
      if (field.type === "checkbox") {
        const label = document.createElement("label");
        label.className = "checkbox-row" + (field.span === 2 ? " span-2" : "");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.id = "field-" + state.category + "-" + field.id;
        cb.checked = Boolean(values[field.id]);
        cb.addEventListener("change", () => {
          values[field.id] = cb.checked;
          renderQr();
        });
        const span = document.createElement("span");
        span.textContent = field.label;
        label.appendChild(cb);
        label.appendChild(span);
        grid.appendChild(label);
        return;
      }

      const wrap = document.createElement("div");
      wrap.className = "field" + (field.span === 2 ? " span-2" : "");
      if (state.category === "wifi" && field.id === "password") {
        wrap.id = "wifi-password-wrap";
        if (values.encryption === "nopass") wrap.style.display = "none";
      }

      const labelEl = document.createElement("label");
      const inputId = "field-" + state.category + "-" + field.id;
      labelEl.setAttribute("for", inputId);
      labelEl.textContent = field.label;
      wrap.appendChild(labelEl);

      let control;
      if (field.type === "textarea") {
        control = document.createElement("textarea");
        control.rows = field.rows || 3;
        control.value = values[field.id] || "";
      } else if (field.type === "select") {
        control = document.createElement("select");
        field.options.forEach((opt) => {
          const o = document.createElement("option");
          o.value = opt.value;
          o.textContent = opt.label;
          if (opt.value === values[field.id]) o.selected = true;
          control.appendChild(o);
        });
      } else {
        control = document.createElement("input");
        control.type = field.type || "text";
        control.value = values[field.id] || "";
      }

      control.id = inputId;
      if (field.placeholder) control.placeholder = field.placeholder;
      if (field.mono) control.classList.add("input-mono");

      const eventName = field.type === "select" ? "change" : "input";
      control.addEventListener(eventName, () => {
        values[field.id] = control.value;
        if (state.category === "wifi" && field.id === "encryption") {
          const passWrap = document.getElementById("wifi-password-wrap");
          if (passWrap) passWrap.style.display = control.value === "nopass" ? "none" : "flex";
        }
        renderQr();
      });

      if (field.prefix) {
        const prefixWrap = document.createElement("div");
        prefixWrap.className = "prefix-input";
        const tag = document.createElement("span");
        tag.className = "prefix-tag";
        tag.textContent = field.prefix;
        prefixWrap.appendChild(tag);
        prefixWrap.appendChild(control);
        wrap.appendChild(prefixWrap);
      } else if (field.type === "password") {
        const passRow = document.createElement("div");
        passRow.className = "password-row";
        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "btn-ghost-sm";
        toggleBtn.textContent = "Show";
        toggleBtn.addEventListener("click", () => {
          const hidden = control.type === "password";
          control.type = hidden ? "text" : "password";
          toggleBtn.textContent = hidden ? "Hide" : "Show";
        });
        passRow.appendChild(control);
        passRow.appendChild(toggleBtn);
        wrap.appendChild(passRow);
      } else {
        wrap.appendChild(control);
      }

      if (field.hint) {
        const hint = document.createElement("p");
        hint.className = "field-hint";
        hint.textContent = field.hint;
        wrap.appendChild(hint);
      }
      grid.appendChild(wrap);
    });
    els.formContainer.appendChild(grid);
  }

  function hexToLuminance(hex) {
    const clean = hex.replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0.5;
    const nums = [0, 2, 4].map((i) => {
      const s = parseInt(clean.slice(i, i + 2), 16) / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * nums[0] + 0.7152 * nums[1] + 0.0722 * nums[2];
  }

  function evaluateScannability() {
    if (!els.scannabilityBanner || !els.scannabilityBannerText) return;
    const bgLum = hexToLuminance(state.bgColor);
    const fgList = state.useGradient ? [state.gradStart, state.gradEnd] : [state.fgColor];
    let minRatio = Infinity;
    let inverted = false;

    for (const fg of fgList) {
      const fgLum = hexToLuminance(fg);
      if (fgLum > bgLum) inverted = true;
      const ratio = (Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05);
      if (ratio < minRatio) minRatio = ratio;
    }

    if (inverted || minRatio < 3) {
      els.scannabilityBanner.className = "scannability-banner status-warn";
      els.scannabilityBannerText.innerHTML = "Low contrast &mdash; darken dots for reliable scanning.";
    } else {
      els.scannabilityBanner.className = "scannability-banner status-good";
      els.scannabilityBannerText.innerHTML = "<strong>Great!</strong> Your QR code is easy to scan.";
    }
  }

  function buildQrOptions(data, dimension, renderType) {
    const fgConfig = state.useGradient
      ? {
          gradient: {
            type: state.gradType,
            rotation: (state.gradAngle * Math.PI) / 180,
            colorStops: [
              { offset: 0, color: state.gradStart },
              { offset: 1, color: state.gradEnd },
            ],
          },
        }
      : { color: state.fgColor };

    return {
      width: dimension,
      height: dimension,
      type: renderType,
      data: data,
      margin: 10,
      qrOptions: { errorCorrectionLevel: state.ecc },
      dotsOptions: { type: state.dotStyle, ...fgConfig },
      cornersSquareOptions: { type: state.cornerSquareStyle, ...fgConfig },
      cornersDotOptions: { type: state.cornerDotStyle, ...fgConfig },
      backgroundOptions: { color: state.bgColor },
      image: state.logoFinalUrl || undefined,
      imageOptions: {
        hideBackgroundDots: true,
        imageSize: state.logoSize,
        margin: 6,
        crossOrigin: "anonymous",
      },
    };
  }

  function syncFramePreview() {
    const frame = FRAMES.find((f) => f.id === state.frameId) || FRAMES[0];
    els.qrFrameWrapper.className = "qr-frame frame-" + frame.style;
    els.qrFrameWrapper.style.setProperty("--frame-accent", state.frameColor);

    const text = state.frameText.trim() || "SCAN ME";
    els.qrFrameTop.textContent = text;
    els.qrFrameBottom.textContent = text;

    const showTop = frame.style === "scan-top" || frame.style === "phone";
    const showBottom = frame.style === "scan-bottom" || frame.style === "badge" || frame.style === "pill-bottom" || frame.style === "polaroid";
    els.qrFrameTop.hidden = !showTop;
    els.qrFrameBottom.hidden = !showBottom;
  }

  function syncAllStyleUI() {
    els.toggleGradient.checked = state.useGradient;
    els.fgSolidWrap.hidden = state.useGradient;
    els.gradStartWrap.hidden = !state.useGradient;
    els.gradEndWrap.hidden = !state.useGradient;
    els.gradOptionsWrap.hidden = !state.useGradient;
    els.gradAngleWrap.hidden = state.gradType !== "linear";

    els.fgColor.value = state.fgColor;
    els.fgHex.textContent = state.fgColor.toUpperCase();
    els.gradStart.value = state.gradStart;
    els.gradStartHex.textContent = state.gradStart.toUpperCase();
    els.gradEnd.value = state.gradEnd;
    els.gradEndHex.textContent = state.gradEnd.toUpperCase();
    els.bgColor.value = state.bgColor;
    els.bgHex.textContent = state.bgColor.toUpperCase();
    els.gradAngle.value = String(state.gradAngle);
    els.gradAngleVal.textContent = state.gradAngle + "°";

    els.frameTextInput.value = state.frameText;
    els.frameColorInput.value = state.frameColor;
    els.frameColorHex.textContent = state.frameColor.toUpperCase();
    syncRangeTrack(els.gradAngle);
    syncRangeTrack(els.logoSize);

    els.gradTypeBtns.forEach((b) => b.classList.toggle("active", b.dataset.gradType === state.gradType));
    els.dotBtns.forEach((b) => b.classList.toggle("active", b.dataset.dot === state.dotStyle));
    els.cornerSquareBtns.forEach((b) => b.classList.toggle("active", b.dataset.cornerSquare === state.cornerSquareStyle));
    els.cornerDotBtns.forEach((b) => b.classList.toggle("active", b.dataset.cornerDot === state.cornerDotStyle));
    els.eccBtns.forEach((b) => b.classList.toggle("active", b.dataset.ecc === state.ecc));
    if (els.qrExportSize) els.qrExportSize.value = String(state.size);

    document.querySelectorAll("[data-template-id], [data-modal-template-id]").forEach((el) => {
      const id = el.dataset.templateId || el.dataset.modalTemplateId;
      el.classList.toggle("active", id === state.templateId);
    });
    document.querySelectorAll("[data-frame-id], [data-modal-frame-id]").forEach((el) => {
      const id = el.dataset.frameId || el.dataset.modalFrameId;
      el.classList.toggle("active", id === state.frameId);
    });
  }

  function renderQr() {
    const schema = QR_TYPES[state.category];
    const result = schema.encode(formData[state.category]);

    if (result.valid) {
      lastValidPayload = result.value;
      els.validationBanner.className = "status-banner status-ok";
      els.validationText.textContent = result.hint || "Valid QR payload ready";
      els.qrOverlay.hidden = true;
      els.qrContainer.style.opacity = "1";
    } else {
      els.validationBanner.className = "status-banner status-err";
      els.validationText.textContent = result.error;
      els.qrOverlay.hidden = false;
      els.qrOverlayMsg.textContent = result.error;
      els.qrContainer.style.opacity = "0.25";
    }

    if (els.qrPrimaryDownload) {
      els.qrPrimaryDownload.disabled = !result.valid;
    }

    if (els.previewMeta) {
      els.previewMeta.textContent = state.size + "×" + state.size + "px · ECC " + state.ecc;
    }
    els.qrContainer.style.backgroundColor = state.bgColor;
    syncFramePreview();
    evaluateScannability();

    if (typeof window.QRCodeStyling === "function") {
      const options = buildQrOptions(lastValidPayload, 260, "svg");
      if (!qrInstance) {
        qrInstance = new window.QRCodeStyling(options);
        els.qrContainer.innerHTML = "";
        qrInstance.append(els.qrContainer);
      } else {
        qrInstance.update(options);
      }
    }
  }

  function syncRangeTrack(input) {
    if (!input) return;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const val = Number(input.value || 0);
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    const pctStr = pct.toFixed(1) + "%";
    input.style.setProperty("--pct", pctStr);
    input.style.setProperty("--range-progress", pctStr);
  }

  function syncAllRangeTracks() {
    document.querySelectorAll('input[type="range"]').forEach(syncRangeTrack);
  }

  function setSubTab(tabName) {
    state.subTab = tabName;
    els.subTabBtns.forEach((b) => {
      const active = b.dataset.subtab === tabName;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    els.subTabPanels.forEach((p) => p.classList.toggle("active", p.id === "subtab-" + tabName));
  }

  function setQrMode(mode) {
    state.qrMode = mode;
    els.qrModeCards.forEach((c) => {
      const active = c.dataset.qrMode === mode;
      c.classList.toggle("active", active);
      c.setAttribute("aria-checked", String(active));
    });
    if (mode === "logo") {
      state.ecc = "H";
      state.logoBadge = true;
      els.toggleLogoBadge.checked = true;
      setSubTab("logo");
      renderLogoQuickStrip();
      if (!state.logoRawUrl) {
        const defaultLogo = LOGO_BY_SLUG[QUICK_LOGOS[0]];
        if (defaultLogo) applyBuiltinLogo(defaultLogo);
      } else {
        syncAllStyleUI();
        refreshLogoOutput();
      }
    } else {
      syncAllStyleUI();
      renderQr();
    }
  }

  function setAppMode(mode) {
    if (mode !== "qr" && mode !== "barcode") return;
    state.appMode = mode;
    els.modePills.forEach((p) => {
      const active = p.dataset.appMode === mode;
      p.classList.toggle("active", active);
      p.setAttribute("aria-selected", String(active));
    });
    if (els.qrStudioSection) els.qrStudioSection.hidden = mode !== "qr";
    if (els.barcodeStudioSection) els.barcodeStudioSection.hidden = mode !== "barcode";

    if (mode === "barcode") renderBarcode();
  }

  function selectCategory(cat) {
    if (!QR_TYPES[cat]) return;
    state.category = cat;
    els.typeCards.forEach((c) => {
      const active = c.dataset.category === cat;
      c.classList.toggle("active", active);
      c.setAttribute("aria-selected", String(active));
    });
    renderCategoryForm();
    renderQr();
  }

  function scrollToSection(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Mobile Menu Drawer Helpers
  const mobileMenuToggle = document.getElementById("mobile-menu-toggle");
  const mobileNavDrawer = document.getElementById("mobile-nav-drawer");

  function setMobileMenuOpen(open) {
    if (!mobileMenuToggle || !mobileNavDrawer) return;
    mobileMenuToggle.setAttribute("aria-expanded", String(open));
    mobileNavDrawer.hidden = !open;
  }

  if (mobileMenuToggle && mobileNavDrawer) {
    mobileMenuToggle.addEventListener("click", () => {
      const isOpen = mobileMenuToggle.getAttribute("aria-expanded") === "true";
      setMobileMenuOpen(!isOpen);
    });
  }

  // Unified Header & Footer Navigation Actions
  function handleNavAction(action, href) {
    setMobileMenuOpen(false);
    if (action === "qr") {
      setAppMode("qr");
      scrollToSection("studio");
    } else if (action === "create") {
      setAppMode("qr");
      scrollToSection("studio");
      setTimeout(() => {
        const firstInput = els.formContainer.querySelector("input, textarea, select");
        if (firstInput) firstInput.focus({ preventScroll: true });
      }, 250);
    } else if (action === "logo-qr") {
      setAppMode("qr");
      setQrMode("logo");
      scrollToSection("customize-studio-card");
    } else if (action === "templates") {
      setAppMode("qr");
      setSubTab("templates");
      scrollToSection("templates-panel");
    } else if (action === "barcode") {
      setAppMode("barcode");
      scrollToSection("barcode-studio");
    } else if (action === "scroll" && href && href.startsWith("#")) {
      scrollToSection(href.slice(1));
    }
  }

  document.querySelectorAll("[data-nav-action]").forEach((el) => {
    el.addEventListener("click", (e) => {
      const action = el.dataset.navAction;
      const href = el.getAttribute("href");
      if (href && href.startsWith("#")) e.preventDefault();
      handleNavAction(action, href);
    });
  });

  document.querySelectorAll("[data-footer-category]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cat = btn.dataset.footerCategory;
      setAppMode("qr");
      selectCategory(cat);
      scrollToSection("studio");
    });
  });

  document.querySelectorAll("[data-open-info-modal]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      openModal(btn.dataset.openInfoModal);
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    setMobileMenuOpen(false);
    document.querySelectorAll(".studio-modal:not([hidden])").forEach((m) => closeModal(m.id));
  });

  document.addEventListener("click", (e) => {
    if (!mobileNavDrawer || mobileNavDrawer.hidden) return;
    const header = document.getElementById("site-header");
    if (header && !header.contains(e.target)) {
      setMobileMenuOpen(false);
    }
  });

  // Top Mode Switcher: QR Code Generator vs Barcode Maker
  els.modePills.forEach((pill) => {
    pill.addEventListener("click", () => setAppMode(pill.dataset.appMode));
  });

  // 5x5 Category Card Selection
  els.typeCards.forEach((card) => {
    card.addEventListener("click", () => selectCategory(card.dataset.category));
  });

  els.qrModeCards.forEach((card) => {
    card.addEventListener("click", () => setQrMode(card.dataset.qrMode));
  });

  els.subTabBtns.forEach((btn) => {
    btn.addEventListener("click", () => setSubTab(btn.dataset.subtab));
  });

  els.tplFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      els.tplFilterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderTemplatesUI(btn.dataset.tplFilter);
    });
  });

  document.querySelectorAll("[data-close-modal]").forEach((el) => {
    el.addEventListener("click", () => closeModal(el.dataset.closeModal));
  });

  // Logotypes modal: Apply selected brand logo
  if (els.logotypesApplyBtn) {
    els.logotypesApplyBtn.addEventListener("click", () => {
      if (modalSelectedLogo && modalSelectedLogo !== "none") {
        const item = LOGO_GROUPS.flatMap((g) => g.items).find((it) => "brand:" + it.slug === modalSelectedLogo);
        if (item) applyBuiltinLogo(item);
      } else {
        clearLogo();
      }
      closeModal("logotypes-modal");
    });
  }

  els.frameTextInput.addEventListener("input", () => {
    state.frameText = els.frameTextInput.value;
    syncFramePreview();
  });
  els.frameColorInput.addEventListener("input", () => {
    state.frameColor = els.frameColorInput.value;
    els.frameColorHex.textContent = state.frameColor.toUpperCase();
    syncFramePreview();
  });

  function bindActiveButtons(nodeList, attrName, onSelect) {
    nodeList.forEach((btn) => {
      btn.addEventListener("click", () => {
        nodeList.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        onSelect(btn.dataset[attrName]);
        renderQr();
      });
    });
  }

  els.presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = PRESETS[btn.dataset.preset];
      if (!preset) return;
      Object.assign(state, preset);
      syncAllStyleUI();
      renderQr();
    });
  });

  els.toggleGradient.addEventListener("change", () => {
    state.useGradient = els.toggleGradient.checked;
    syncAllStyleUI();
    renderQr();
  });
  els.fgColor.addEventListener("input", () => { state.fgColor = els.fgColor.value; syncAllStyleUI(); renderQr(); });
  els.gradStart.addEventListener("input", () => { state.gradStart = els.gradStart.value; syncAllStyleUI(); renderQr(); });
  els.gradEnd.addEventListener("input", () => { state.gradEnd = els.gradEnd.value; syncAllStyleUI(); renderQr(); });
  els.bgColor.addEventListener("input", () => { state.bgColor = els.bgColor.value; syncAllStyleUI(); renderQr(); });
  els.gradAngle.addEventListener("input", () => { state.gradAngle = Number(els.gradAngle.value); syncAllStyleUI(); renderQr(); });

  bindActiveButtons(els.gradTypeBtns, "gradType", (val) => { state.gradType = val; syncAllStyleUI(); });
  bindActiveButtons(els.dotBtns, "dot", (val) => { state.dotStyle = val; });
  bindActiveButtons(els.cornerSquareBtns, "cornerSquare", (val) => { state.cornerSquareStyle = val; });
  bindActiveButtons(els.cornerDotBtns, "cornerDot", (val) => { state.cornerDotStyle = val; });
  bindActiveButtons(els.eccBtns, "ecc", (val) => { state.ecc = val; });

  if (els.qrExportSize) {
    els.qrExportSize.addEventListener("change", () => {
      state.size = Number(els.qrExportSize.value) || 1000;
      renderQr();
    });
  }

  // Logo Upload & Badge Toggle
  els.toggleLogoBadge.addEventListener("change", () => {
    state.logoBadge = els.toggleLogoBadge.checked;
    refreshLogoOutput();
  });

  function loadLogoFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.logoId = null;
      state.logoAsset = null;
      state.logoRawUrl = String(reader.result);
      state.logoFileName = file.name;
      updateLogoPreviewUI();
      if (state.ecc !== "H") {
        state.ecc = "H";
        syncAllStyleUI();
      }
      renderLogoQuickStrip();
      refreshLogoOutput();
    };
    reader.readAsDataURL(file);
  }

  els.logoInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) loadLogoFile(file);
  });
  els.logoDropzone.addEventListener("dragover", (e) => { e.preventDefault(); els.logoDropzone.classList.add("dragging"); });
  els.logoDropzone.addEventListener("dragleave", () => { els.logoDropzone.classList.remove("dragging"); });
  els.logoDropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    els.logoDropzone.classList.remove("dragging");
    const file = e.dataTransfer && e.dataTransfer.files[0];
    if (file) loadLogoFile(file);
  });
  els.logoSize.addEventListener("input", () => {
    state.logoSize = Number(els.logoSize.value);
    if (els.logoSizeVal) els.logoSizeVal.textContent = state.logoSize.toFixed(2);
    syncRangeTrack(els.logoSize);
    renderQr();
  });
  els.removeLogoBtn.addEventListener("click", clearLogo);

  // Reset Style
  els.resetStyleBtn.addEventListener("click", () => {
    Object.assign(state, PRESETS["indigo-mist"], {
      qrMode: "classic",
      templateId: "none",
      frameId: "none",
      frameText: "SCAN ME",
      frameColor: "#F97316",
      dotStyle: "rounded",
      cornerSquareStyle: "extra-rounded",
      cornerDotStyle: "dot",
      ecc: "M",
      logoId: null,
      logoAsset: null,
      logoRawUrl: null,
      logoFinalUrl: null,
      logoFileName: "",
      logoSize: 0.30,
      size: 1000,
    });
    if (els.qrExportFormat) els.qrExportFormat.value = "png";
    if (els.qrExportSize) els.qrExportSize.value = "1000";
    els.logoInput.value = "";
    els.logoPreviewState.hidden = true;
    els.logoSize.value = "0.30";
    if (els.logoSizeVal) els.logoSizeVal.textContent = "0.30";
    els.qrModeCards.forEach((c) => {
      const active = c.dataset.qrMode === "classic";
      c.classList.toggle("active", active);
      c.setAttribute("aria-checked", String(active));
    });
    renderLogoQuickStrip();
    syncAllStyleUI();
    renderQr();
  });

  // Primary QR Code Download (Selected Format & Size)
  if (els.qrPrimaryDownload) {
    els.qrPrimaryDownload.addEventListener("click", async () => {
      const format = (els.qrExportFormat && els.qrExportFormat.value) || "png";
      const size = Number((els.qrExportSize && els.qrExportSize.value) || state.size) || 1000;
      state.size = size;
      const result = QR_TYPES[state.category].encode(formData[state.category]);
      if (!result.valid || typeof window.QRCodeStyling !== "function") return;

      const origText = els.qrPrimaryDownload.textContent;
      els.qrPrimaryDownload.textContent = "Preparing " + format.toUpperCase() + "...";
      els.qrPrimaryDownload.disabled = true;

      try {
        const blob = await exportCurrentQrBlob(format, result.value);
        if (!blob) return;

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "quickqr-" + state.category + "-" + state.size + "px." + format;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        if (typeof showToast === "function") {
          showToast("Downloaded QR (" + format.toUpperCase() + " · " + state.size + "px)");
        }
      } finally {
        els.qrPrimaryDownload.textContent = origText;
        els.qrPrimaryDownload.disabled = false;
      }
    });
  }

  // =========================================================
  // Dedicated Barcode Maker (JsBarcode)
  // =========================================================
  function renderBarcode() {
    if (typeof window.JsBarcode !== "function") return;

    const val = barcodeState.value.trim();
    els.bcMeta.textContent = barcodeState.format + " · " + barcodeState.width + "px × " + barcodeState.height + "px";

    if (!val) {
      barcodeState.isValid = false;
      els.bcStatusBanner.className = "status-banner status-err";
      els.bcStatusText.textContent = "Enter barcode data to generate preview.";
      els.bcOverlay.hidden = false;
      els.bcOverlayMsg.textContent = "Enter barcode characters or click Use Sample.";
      els.bcBadge.className = "scan-badge scan-warning";
      els.bcBadge.textContent = "Input Required";
      if (els.bcPrimaryDownload) els.bcPrimaryDownload.disabled = true;
      return;
    }

    let validFlag = true;
    try {
      window.JsBarcode(els.bcSvg, val, {
        format: barcodeState.format,
        width: barcodeState.width,
        height: barcodeState.height,
        margin: barcodeState.margin,
        lineColor: barcodeState.lineColor,
        background: barcodeState.bgColor,
        displayValue: barcodeState.displayValue,
        font: "JetBrains Mono, monospace",
        fontSize: 15,
        valid: (v) => { validFlag = v; },
      });
    } catch {
      validFlag = false;
    }

    barcodeState.isValid = validFlag;
    if (els.bcPrimaryDownload) els.bcPrimaryDownload.disabled = !validFlag;

    if (validFlag) {
      els.bcStatusBanner.className = "status-banner status-ok";
      els.bcStatusText.textContent = "Valid " + barcodeState.format + " barcode generated";
      els.bcOverlay.hidden = true;
      els.bcBadge.className = "scan-badge scan-optimal";
      els.bcBadge.textContent = "Valid Format";
    } else {
      const hintMap = {
        EAN13: "EAN-13 requires 12 or 13 numeric digits.",
        EAN8: "EAN-8 requires 7 or 8 numeric digits.",
        UPC: "UPC-A requires 11 or 12 numeric digits.",
        ITF14: "ITF-14 requires 13 or 14 numeric digits.",
        MSI: "MSI requires numeric digits only.",
        pharmacode: "Pharmacode requires an integer between 3 and 131070.",
        CODE39: "CODE39 supports uppercase letters, digits, and - . $ / + % space.",
        CODE128: "Check input characters for CODE128.",
      };
      const errMsg = hintMap[barcodeState.format] || "Invalid value for " + barcodeState.format + ".";
      els.bcStatusBanner.className = "status-banner status-err";
      els.bcStatusText.textContent = errMsg;
      els.bcOverlay.hidden = false;
      els.bcOverlayMsg.textContent = errMsg;
      els.bcBadge.className = "scan-badge scan-warning";
      els.bcBadge.textContent = "Invalid Digits";
    }
  }

  let lastSampleVal = BARCODE_SAMPLES.CODE128;
  els.bcFormat.addEventListener("change", () => {
    const newFmt = els.bcFormat.value;
    barcodeState.format = newFmt;
    if (els.bcValue.value.trim() === lastSampleVal || !els.bcValue.value.trim()) {
      const nextSample = BARCODE_SAMPLES[newFmt] || "123456";
      els.bcValue.value = nextSample;
      barcodeState.value = nextSample;
      lastSampleVal = nextSample;
    }
    renderBarcode();
  });

  els.bcSampleBtn.addEventListener("click", () => {
    const sample = BARCODE_SAMPLES[barcodeState.format] || "123456";
    els.bcValue.value = sample;
    barcodeState.value = sample;
    lastSampleVal = sample;
    renderBarcode();
  });

  els.bcValue.addEventListener("input", () => { barcodeState.value = els.bcValue.value; renderBarcode(); });
  els.bcWidth.addEventListener("input", () => {
    barcodeState.width = Number(els.bcWidth.value);
    els.bcWidthVal.textContent = barcodeState.width + " px";
    syncRangeTrack(els.bcWidth);
    renderBarcode();
  });
  els.bcHeight.addEventListener("input", () => {
    barcodeState.height = Number(els.bcHeight.value);
    els.bcHeightVal.textContent = barcodeState.height + " px";
    syncRangeTrack(els.bcHeight);
    renderBarcode();
  });
  els.bcMargin.addEventListener("input", () => {
    barcodeState.margin = Number(els.bcMargin.value);
    els.bcMarginVal.textContent = barcodeState.margin + " px";
    syncRangeTrack(els.bcMargin);
    renderBarcode();
  });
  els.bcLineColor.addEventListener("input", () => {
    barcodeState.lineColor = els.bcLineColor.value;
    els.bcLineHex.textContent = barcodeState.lineColor.toUpperCase();
    renderBarcode();
  });
  els.bcBgColor.addEventListener("input", () => {
    barcodeState.bgColor = els.bcBgColor.value;
    els.bcBgHex.textContent = barcodeState.bgColor.toUpperCase();
    renderBarcode();
  });
  els.bcDisplayText.addEventListener("change", () => {
    barcodeState.displayValue = els.bcDisplayText.checked;
    renderBarcode();
  });

  els.bcFormatPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const fmt = pill.dataset.bcFormat || "png";
      barcodeState.exportFormat = fmt;
      els.bcFormatPills.forEach((p) => {
        const active = p === pill;
        p.classList.toggle("active", active);
        p.setAttribute("aria-checked", String(active));
      });
      if (els.bcDlFmtLabel) els.bcDlFmtLabel.textContent = fmt.toUpperCase();
    });
  });

  if (els.bcPrimaryDownload) {
    els.bcPrimaryDownload.addEventListener("click", () => {
      if (!barcodeState.isValid) return;
      const fmt = barcodeState.exportFormat || "png";
      const serializer = new XMLSerializer();
      const svgStr = serializer.serializeToString(els.bcSvg);

      if (fmt === "svg") {
        const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "barcode-" + barcodeState.format.toLowerCase() + ".svg";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        if (typeof showToast === "function") showToast("Barcode downloaded (SVG)!");
        return;
      }

      const svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
      const svgUrl = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const scale = 2;
        const w = (img.width || 400) * scale;
        const h = (img.height || 160) * scale;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = barcodeState.bgColor;
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(svgUrl);

        canvas.toBlob((blob) => {
          if (!blob) return;
          const dlUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = dlUrl;
          a.download = "barcode-" + barcodeState.format.toLowerCase() + "." + fmt;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(dlUrl);
          if (typeof showToast === "function") showToast("Barcode downloaded (" + fmt.toUpperCase() + ")!");
        }, fmt === "jpg" ? "image/jpeg" : "image/png", 0.95);
      };
      img.src = svgUrl;
    });
  }

  // FAQ Accordion
  document.querySelectorAll(".faq-trigger").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const item = trigger.closest(".faq-item");
      const isOpen = item.classList.toggle("open");
      trigger.setAttribute("aria-expanded", String(isOpen));
    });
  });

  // =========================================================
  // 1. Light / Dark Mode Theme Toggle (localStorage + OS sync)
  // =========================================================
  const THEME_KEY = "quickqr-theme";
  const themeToggleBtn = document.getElementById("theme-toggle-btn");
  const themeIconMoon = document.getElementById("theme-icon-moon");
  const themeIconSun = document.getElementById("theme-icon-sun");
  const themeToggleText = document.getElementById("theme-toggle-text");

  function applyTheme(theme, persist) {
    const isDark = theme === "dark";
    if (isDark) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    if (themeToggleBtn) {
      themeToggleBtn.setAttribute("aria-pressed", String(isDark));
      themeToggleBtn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    }
    if (themeIconMoon) themeIconMoon.hidden = isDark;
    if (themeIconSun) themeIconSun.hidden = !isDark;
    if (themeToggleText) themeToggleText.textContent = isDark ? "Light" : "Dark";
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
      } catch {}
    }
  }

  (function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch {}
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial = saved ? saved : (prefersDark ? "dark" : "light");
    applyTheme(initial, false);

    if (window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const onOsChange = (e) => {
        let explicit = null;
        try { explicit = localStorage.getItem(THEME_KEY); } catch {}
        if (!explicit) applyTheme(e.matches ? "dark" : "light", false);
      };
      if (typeof mq.addEventListener === "function") mq.addEventListener("change", onOsChange);
    }
  })();

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      applyTheme(isDark ? "light" : "dark", true);
    });
  }

  // =========================================================
  // 2. 5-Star Customer Reviews & Interactive Write-a-Review
  // =========================================================
  const REVIEWS_KEY = "quickqr-user-reviews";
  const toggleReviewFormBtn = document.getElementById("toggle-review-form-btn");
  const cancelReviewBtn = document.getElementById("cancel-review-btn");
  const reviewFormCard = document.getElementById("review-form-card");
  const reviewSubmitForm = document.getElementById("review-submit-form");
  const reviewStarBtns = document.querySelectorAll("#review-star-picker .star-pick-btn");
  const reviewNameInput = document.getElementById("review-name");
  const reviewRoleInput = document.getElementById("review-role");
  const reviewCommentInput = document.getElementById("review-comment");
  const reviewFormStatus = document.getElementById("review-form-status");
  const reviewsGrid = document.getElementById("reviews-grid");
  const reviewsCountBadge = document.getElementById("reviews-count-badge");

  let selectedReviewStars = 5;
  let extraReviewCount = 0;

  function renderStarPicker(hoverCount) {
    const activeCount = hoverCount || selectedReviewStars;
    reviewStarBtns.forEach((btn) => {
      const val = Number(btn.dataset.star);
      btn.classList.toggle("active", val <= activeCount);
    });
  }

  reviewStarBtns.forEach((btn) => {
    btn.addEventListener("mouseenter", () => renderStarPicker(Number(btn.dataset.star)));
    btn.addEventListener("mouseleave", () => renderStarPicker(0));
    btn.addEventListener("click", () => {
      selectedReviewStars = Number(btn.dataset.star);
      renderStarPicker(0);
    });
  });

  function setReviewFormOpen(open) {
    if (!reviewFormCard || !toggleReviewFormBtn) return;
    reviewFormCard.hidden = !open;
    toggleReviewFormBtn.setAttribute("aria-expanded", String(open));
    if (reviewFormStatus) reviewFormStatus.hidden = true;
    if (open && reviewNameInput) reviewNameInput.focus();
  }

  if (toggleReviewFormBtn) {
    toggleReviewFormBtn.addEventListener("click", () => {
      const isOpen = reviewFormCard && !reviewFormCard.hidden;
      setReviewFormOpen(!isOpen);
    });
  }

  if (cancelReviewBtn) {
    cancelReviewBtn.addEventListener("click", () => setReviewFormOpen(false));
  }

  function getInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "QR";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function createReviewCardElement(entry) {
    const card = document.createElement("article");
    card.className = "glass-card review-card";

    const topBlock = document.createElement("div");
    const cardTop = document.createElement("div");
    cardTop.className = "review-card-top";

    const starsDiv = document.createElement("div");
    starsDiv.className = "gold-stars";
    const count = Math.max(1, Math.min(5, Number(entry.stars) || 5));
    starsDiv.setAttribute("aria-label", count + " out of 5 stars");
    starsDiv.textContent = "\u2605".repeat(count) + "\u2606".repeat(5 - count);

    const badge = document.createElement("span");
    badge.className = "verified-user-badge";
    badge.textContent = "Verified Free User";

    cardTop.appendChild(starsDiv);
    cardTop.appendChild(badge);

    const quote = document.createElement("p");
    quote.className = "review-quote";
    quote.textContent = "\u201C" + entry.comment + "\u201D";

    topBlock.appendChild(cardTop);
    topBlock.appendChild(quote);

    const row = document.createElement("div");
    row.className = "reviewer-row";

    const avatar = document.createElement("span");
    avatar.className = "reviewer-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = getInitials(entry.name);

    const meta = document.createElement("div");
    meta.className = "reviewer-meta";
    const strong = document.createElement("strong");
    strong.textContent = entry.name;
    const small = document.createElement("small");
    small.textContent = entry.role || "Verified Creator";
    meta.appendChild(strong);
    meta.appendChild(small);

    row.appendChild(avatar);
    row.appendChild(meta);

    card.appendChild(topBlock);
    card.appendChild(row);
    return card;
  }

  function updateReviewsCountBadge() {
    if (!reviewsCountBadge) return;
    const total = 2480 + extraReviewCount;
    reviewsCountBadge.textContent = "Based on " + total.toLocaleString("en-US") + "+ verified creators & businesses";
  }

  (function loadSavedReviews() {
    if (!reviewsGrid) return;
    try {
      const raw = localStorage.getItem(REVIEWS_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (Array.isArray(saved) && saved.length) {
        for (let i = saved.length - 1; i >= 0; i--) {
          const item = saved[i];
          if (item && item.name && item.comment) {
            reviewsGrid.prepend(createReviewCardElement(item));
            extraReviewCount++;
          }
        }
        updateReviewsCountBadge();
      }
    } catch {}
  })();

  if (reviewSubmitForm) {
    reviewSubmitForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = reviewNameInput ? reviewNameInput.value.trim() : "";
      const role = reviewRoleInput ? reviewRoleInput.value.trim() : "";
      const comment = reviewCommentInput ? reviewCommentInput.value.trim() : "";

      if (!name || !comment) {
        if (reviewFormStatus) {
          reviewFormStatus.textContent = "Please enter both your name and a short review comment.";
          reviewFormStatus.hidden = false;
        }
        return;
      }

      const newEntry = {
        stars: selectedReviewStars,
        name: name,
        role: role || "QUICK QR User",
        comment: comment,
      };

      if (reviewsGrid) {
        reviewsGrid.prepend(createReviewCardElement(newEntry));
      }
      extraReviewCount++;
      updateReviewsCountBadge();

      try {
        const existing = JSON.parse(localStorage.getItem(REVIEWS_KEY) || "[]");
        const updated = Array.isArray(existing) ? [newEntry, ...existing].slice(0, 12) : [newEntry];
        localStorage.setItem(REVIEWS_KEY, JSON.stringify(updated));
      } catch {}

      reviewSubmitForm.reset();
      selectedReviewStars = 5;
      renderStarPicker(0);
      setReviewFormOpen(false);
    });
  }

  // =========================================================
  // 3. Sleek, Ultra-Responsive Professional AI Cursor
  // =========================================================
  (function initAiCursor() {
    const ring = document.getElementById("ai-cursor-ring");
    const dot = document.getElementById("ai-cursor-dot");
    if (!ring || !dot || !window.matchMedia) return;

    const hasFinePointer =
      window.matchMedia("(any-pointer: fine)").matches ||
      window.matchMedia("(pointer: fine)").matches;
    if (!hasFinePointer) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    let scale = 1;
    let targetScale = 1;
    let rafId = null;
    let visible = false;

    const interactiveSelector = "a, button, select, summary, [role='button'], [role='tab'], [role='radio'], .type-card, .qr-mode-card, .opt-btn, .thumb-tile, .logo-quick-tile, .brand-tile, .preset-btn, .seg-btn, .pill-btn, .subtab-btn, .mode-pill, .download-btn, .barcode-download-btn, .logo-upload-btn, .faq-trigger, .review-card, input[type='checkbox'], input[type='range'], input[type='color']";
    const textSelector = "input[type='text'], input[type='email'], input[type='tel'], input[type='url'], input[type='number'], input[type='password'], input[type='search'], input:not([type]), textarea";

    function animate() {
      if (reducedMotion) {
        ringX = targetX;
        ringY = targetY;
        scale = targetScale;
        ring.style.transform = "translate3d(" + ringX + "px, " + ringY + "px, 0) scale(" + scale + ")";
        rafId = null;
        return;
      }

      const dx = targetX - ringX;
      const dy = targetY - ringY;
      const ds = targetScale - scale;
      ringX += dx * 0.24;
      ringY += dy * 0.24;
      scale += ds * 0.22;

      ring.style.transform = "translate3d(" + ringX.toFixed(2) + "px, " + ringY.toFixed(2) + "px, 0) scale(" + scale.toFixed(3) + ")";

      if (Math.abs(dx) > 0.15 || Math.abs(dy) > 0.15 || Math.abs(ds) > 0.005) {
        rafId = requestAnimationFrame(animate);
      } else {
        ringX = targetX;
        ringY = targetY;
        scale = targetScale;
        ring.style.transform = "translate3d(" + ringX + "px, " + ringY + "px, 0) scale(" + scale + ")";
        rafId = null;
      }
    }

    function ensureAnimate() {
      if (reducedMotion) {
        animate();
        return;
      }
      if (!rafId) rafId = requestAnimationFrame(animate);
    }

    function handleMove(clientX, clientY, rawTarget) {
      targetX = clientX;
      targetY = clientY;
      dot.style.transform = "translate3d(" + targetX + "px, " + targetY + "px, 0)";

      if (!visible) {
        visible = true;
        ringX = targetX;
        ringY = targetY;
        ring.classList.add("is-visible");
        dot.classList.add("is-visible");
      }

      const targetEl = rawTarget instanceof Element
        ? rawTarget
        : document.elementFromPoint(clientX, clientY);
      const isText = Boolean(targetEl && targetEl.closest(textSelector));
      const isInteractive = !isText && Boolean(targetEl && targetEl.closest(interactiveSelector));

      ring.classList.toggle("is-text", isText);
      dot.classList.toggle("is-text", isText);
      ring.classList.toggle("is-hovering", isInteractive);
      targetScale = isInteractive ? 1.42 : 1;
      ensureAnimate();
    }

    document.addEventListener("pointermove", (e) => {
      if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      handleMove(e.clientX, e.clientY, e.target);
    }, { passive: true });

    document.addEventListener("mousemove", (e) => {
      handleMove(e.clientX, e.clientY, e.target);
    }, { passive: true });

    document.addEventListener("pointerdown", (e) => {
      if (e.pointerType && e.pointerType === "touch") {
        visible = false;
        ring.classList.remove("is-visible");
        dot.classList.remove("is-visible");
        return;
      }
      if (!visible) return;
      targetScale = 0.82;
      ensureAnimate();
    }, { passive: true });

    document.addEventListener("pointerup", () => {
      if (!visible) return;
      targetScale = ring.classList.contains("is-hovering") ? 1.42 : 1;
      ensureAnimate();
    }, { passive: true });

    document.addEventListener("mouseleave", () => {
      visible = false;
      ring.classList.remove("is-visible");
      dot.classList.remove("is-visible");
    });
  })();

  // =========================================================
  // 4. Toast Notification, Copy Image & Print QR
  // =========================================================
  const appToast = document.getElementById("app-toast");
  let toastTimer = null;

  function showToast(message) {
    if (!appToast) return;
    appToast.textContent = message;
    appToast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      appToast.classList.remove("show");
    }, 2400);
  }

  const copyImageBtn = document.getElementById("copy-image-btn");
  const printQrBtn = document.getElementById("print-qr-btn");
  let activePrintUrl = null;

  if (copyImageBtn) {
    copyImageBtn.addEventListener("click", async () => {
      const result = QR_TYPES[state.category].encode(formData[state.category]);
      if (!result.valid) return;
      copyImageBtn.disabled = true;
      try {
        const blob = await exportCurrentQrBlob("png", result.value);
        if (!blob) return;
        if (navigator.clipboard && window.ClipboardItem) {
          await navigator.clipboard.write([new window.ClipboardItem({ "image/png": blob })]);
          saveToHistory(result.value, true);
          showToast("Copied!");
        } else {
          showToast("Clipboard image write not supported in this browser.");
        }
      } catch {
        showToast("Unable to copy image — try PNG download.");
      } finally {
        copyImageBtn.disabled = false;
      }
    });
  }

  if (printQrBtn) {
    printQrBtn.addEventListener("click", async () => {
      const result = QR_TYPES[state.category].encode(formData[state.category]);
      if (!result.valid) return;
      printQrBtn.disabled = true;
      try {
        const blob = await exportCurrentQrBlob("png", result.value);
        if (!blob) return;
        saveToHistory(result.value, true);
        const printImg = document.getElementById("qr-print-img");
        const printLabel = document.getElementById("qr-print-label");
        const printPayload = document.getElementById("qr-print-payload");
        if (!printImg) return;
        if (activePrintUrl) URL.revokeObjectURL(activePrintUrl);
        activePrintUrl = URL.createObjectURL(blob);
        if (printLabel) {
          printLabel.textContent = state.frameId !== "none" ? (state.frameText.trim() || "SCAN ME") : "QUICK QR";
        }
        if (printPayload) printPayload.textContent = result.value;
        printImg.onload = () => {
          window.print();
        };
        printImg.src = activePrintUrl;
      } finally {
        printQrBtn.disabled = false;
      }
    });
  }

  // =========================================================
  // 5. Recent QR History Drawer (localStorage: quickqr-history)
  // =========================================================
  const HISTORY_KEY = "quickqr-history";
  const headerHistoryBtn = document.getElementById("header-history-btn");
  const historyCountBadge = document.getElementById("history-count-badge");
  const historyDrawerWrap = document.getElementById("history-drawer-wrap");
  const historyBackdrop = document.getElementById("history-backdrop");
  const closeHistoryBtn = document.getElementById("close-history-btn");
  const clearHistoryBtn = document.getElementById("clear-history-btn");
  const historyListEl = document.getElementById("history-list");
  let historyDebounceTimer = null;
  let hasUserInteracted = false;

  document.addEventListener("input", () => { hasUserInteracted = true; }, { passive: true });
  document.addEventListener("change", () => { hasUserInteracted = true; }, { passive: true });

  function getHistoryItems() {
    try {
      const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function setHistoryItems(items) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 10)));
    } catch {}
    renderHistoryUI();
  }

  function saveToHistory(payload, force) {
    if (!payload) return;
    if (!force && !hasUserInteracted) return;
    const items = getHistoryItems();
    const colorTag = state.useGradient ? state.gradStart : state.fgColor;
    const duplicateIdx = items.findIndex(
      (it) => it.category === state.category && it.payload === payload && it.colorTag === colorTag
    );
    if (duplicateIdx !== -1) {
      const existing = items.splice(duplicateIdx, 1)[0];
      existing.timestamp = Date.now();
      items.unshift(existing);
      setHistoryItems(items);
      return;
    }

    const entry = {
      id: "h_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      category: state.category,
      label: (QR_TYPES[state.category] && QR_TYPES[state.category].label) || state.category,
      payload: payload,
      colorTag: colorTag,
      formSnapshot: { ...(formData[state.category] || {}) },
      styleSnapshot: {
        fgColor: state.fgColor,
        bgColor: state.bgColor,
        useGradient: state.useGradient,
        gradStart: state.gradStart,
        gradEnd: state.gradEnd,
        gradType: state.gradType,
        gradAngle: state.gradAngle,
        dotStyle: state.dotStyle,
        cornerSquareStyle: state.cornerSquareStyle,
        cornerDotStyle: state.cornerDotStyle,
        ecc: state.ecc,
        frameId: state.frameId,
        frameText: state.frameText,
        frameColor: state.frameColor,
      },
      timestamp: Date.now(),
    };
    items.unshift(entry);
    setHistoryItems(items);
  }

  function scheduleHistorySave(payload) {
    clearTimeout(historyDebounceTimer);
    historyDebounceTimer = setTimeout(() => {
      saveToHistory(payload, false);
    }, 1800);
  }

  function formatRelativeTime(ts) {
    const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diff < 60) return "Just now";
    if (diff < 3600) return Math.floor(diff / 60) + "m ago";
    if (diff < 86400) return Math.floor(diff / 3600) + "h ago";
    return new Date(ts).toLocaleDateString();
  }

  function renderHistoryUI() {
    const items = getHistoryItems();
    if (historyCountBadge) {
      historyCountBadge.textContent = String(items.length);
      historyCountBadge.hidden = items.length === 0;
    }
    if (!historyListEl) return;
    historyListEl.innerHTML = "";
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "history-empty";
      empty.textContent = "No recent QR codes yet. Generate or download a QR code to see it here.";
      historyListEl.appendChild(empty);
      return;
    }

    items.forEach((item) => {
      const row = document.createElement("div");
      row.className = "history-item";

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = "history-item-main";
      mainBtn.addEventListener("click", () => {
        if (item.category && QR_TYPES[item.category]) {
          if (item.formSnapshot) {
            formData[item.category] = { ...QR_TYPES[item.category].defaults, ...item.formSnapshot };
          }
          if (item.styleSnapshot) {
            Object.assign(state, item.styleSnapshot);
          }
          setAppMode("qr");
          selectCategory(item.category);
          syncAllStyleUI();
          renderQr();
          setHistoryDrawerOpen(false);
          scrollToSection("studio");
          showToast("Loaded from history");
        }
      });

      const swatch = document.createElement("span");
      swatch.className = "history-color-swatch";
      const dot = document.createElement("span");
      dot.className = "history-color-dot";
      dot.style.background = item.colorTag || "#F97316";
      swatch.appendChild(dot);

      const meta = document.createElement("span");
      meta.className = "history-item-meta";
      const top = document.createElement("span");
      top.className = "history-item-top";
      const pill = document.createElement("span");
      pill.className = "history-cat-pill";
      pill.textContent = item.label || item.category;
      const time = document.createElement("span");
      time.className = "history-item-time";
      time.textContent = formatRelativeTime(item.timestamp);
      top.appendChild(pill);
      top.appendChild(time);

      const payloadEl = document.createElement("span");
      payloadEl.className = "history-item-payload";
      payloadEl.textContent = item.payload;

      meta.appendChild(top);
      meta.appendChild(payloadEl);
      mainBtn.appendChild(swatch);
      mainBtn.appendChild(meta);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "history-delete-btn";
      delBtn.setAttribute("aria-label", "Remove item from history");
      delBtn.textContent = "\u00D7";
      delBtn.addEventListener("click", () => {
        setHistoryItems(getHistoryItems().filter((x) => x.id !== item.id));
      });

      row.appendChild(mainBtn);
      row.appendChild(delBtn);
      historyListEl.appendChild(row);
    });
  }

  function setHistoryDrawerOpen(open) {
    if (!historyDrawerWrap) return;
    historyDrawerWrap.hidden = !open;
    if (headerHistoryBtn) headerHistoryBtn.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("modal-open", open);
    if (open) renderHistoryUI();
  }

  if (headerHistoryBtn) headerHistoryBtn.addEventListener("click", () => setHistoryDrawerOpen(true));
  if (closeHistoryBtn) closeHistoryBtn.addEventListener("click", () => setHistoryDrawerOpen(false));
  if (historyBackdrop) historyBackdrop.addEventListener("click", () => setHistoryDrawerOpen(false));
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener("click", () => {
      setHistoryItems([]);
      showToast("History cleared");
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && historyDrawerWrap && !historyDrawerWrap.hidden) {
      setHistoryDrawerOpen(false);
    }
  });
  renderHistoryUI();

  // =========================================================
  // 6. Lightweight Auth Session Sync (login.html <-> index.html)
  // =========================================================
  const headerLoginBtn = document.getElementById("header-login-btn");
  const headerLogoutBtn = document.getElementById("header-logout-btn");
  const mobileLoginBtn = document.getElementById("mobile-login-btn");
  const mobileLogoutBtn = document.getElementById("mobile-logout-btn");

  function updateAuthHeaderUI(user) {
    const isLoggedIn = Boolean(user);
    if (headerLoginBtn) headerLoginBtn.hidden = isLoggedIn;
    if (headerLogoutBtn) headerLogoutBtn.hidden = !isLoggedIn;
    if (mobileLoginBtn) mobileLoginBtn.hidden = isLoggedIn;
    if (mobileLogoutBtn) mobileLogoutBtn.hidden = !isLoggedIn;
  }

  async function checkAuthSession() {
    try {
      const res = await fetch("/api/auth/me", { credentials: "same-origin" });
      if (!res.ok) return;
      const data = await res.json();
      updateAuthHeaderUI(data && data.user ? data.user : null);
    } catch {}
  }

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch {}
    updateAuthHeaderUI(null);
    showToast("Logged out");
  }

  if (headerLogoutBtn) headerLogoutBtn.addEventListener("click", handleLogout);
  if (mobileLogoutBtn) mobileLogoutBtn.addEventListener("click", handleLogout);

  // Initialize Icons, Templates, Frames, Logos, Studio, and SEO Page Defaults
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
  renderTemplatesUI("all");
  renderFramesUI();
  renderLogoQuickStrip();
  if (els.logoSizeVal) els.logoSizeVal.textContent = Number(els.logoSize.value).toFixed(2);
  syncAllStyleUI();
  syncAllRangeTracks();

  const bodyDataset = document.body ? document.body.dataset : {};
  if (bodyDataset.defaultCategory && QR_TYPES[bodyDataset.defaultCategory]) {
    selectCategory(bodyDataset.defaultCategory);
  } else {
    renderCategoryForm();
    renderQr();
  }
  if ((bodyDataset.defaultQrmode || bodyDataset.defaultQrMode) === "logo") {
    setQrMode("logo");
  }
  if (bodyDataset.defaultMode) {
    setAppMode(bodyDataset.defaultMode);
  }
  renderBarcode();
  checkAuthSession();
})();
