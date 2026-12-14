function formatSocialHref(rawValue, platform) {
  const value = (rawValue || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;

  const cleanHandle = value.replace(/^@+/, "");
  if (!cleanHandle) return "";

  if (platform === "instagram") {
    return `https://www.instagram.com/${encodeURIComponent(cleanHandle)}/`;
  }
  if (platform === "tiktok") {
    return `https://www.tiktok.com/@${encodeURIComponent(cleanHandle)}`;
  }
  return "";
}

function getListingPhotoData(listing, fallbackImageUrl = "") {
  const uploadedUrl = (listing.photoUrl || listing.imageUrl || listing.image || "").trim();
  if (uploadedUrl) {
    return { src: uploadedUrl, showSampleBadge: false };
  }

  const businessTitle = (listing.name || listing.bizName || "").trim().toLowerCase();
  if (businessTitle === "second hand scoop" && fallbackImageUrl) {
    return { src: fallbackImageUrl, showSampleBadge: true };
  }

  return { src: "", showSampleBadge: false };
}

function renderListingExtrasHtml(listing) {
  const email = (listing.email || listing.bizEmail || "").trim();
  const instagramHref = formatSocialHref(
    listing.instagram || listing.bizInstagram || "",
    "instagram"
  );
  const tiktokHref = formatSocialHref(
    listing.tiktok || listing.bizTiktok || "",
    "tiktok"
  );

  const safeEmailAttr = email.replace(/"/g, "&quot;");
  const emailLine = email
    ? `<p class="biz-extra-email">✉️ <a class="email-link" href="mailto:${safeEmailAttr}">${email}</a></p>`
    : "";

  const igLink = instagramHref
    ? `<a class="ig-link biz-social-pill" href="${instagramHref}" target="_blank" rel="noopener noreferrer">Instagram</a>`
    : "";

  const ttLink = tiktokHref
    ? `<a class="tt-link biz-social-pill" href="${tiktokHref}" target="_blank" rel="noopener noreferrer">TikTok</a>`
    : "";

  const socialRow =
    igLink || ttLink
      ? `<div class="biz-social-row">${igLink}${ttLink}</div>`
      : "";

  const photoNote = `<p class="biz-photo-notice">Want to see more? Contact the business for additional photos.</p>`;

  return `${emailLine}${socialRow}${photoNote}`;
}
