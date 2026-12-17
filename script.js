import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCaw-VJkqlTWR1aJoF31YqoW7zfrqm3MPo",
  authDomain: "bizshoutoutdb.firebaseapp.com",
  projectId: "bizshoutoutdb",
  storageBucket: "bizshoutoutdb.firebasestorage.app",
  messagingSenderId: "931097528749",
  appId: "1:931097528749:web:4afd0fd5a96a5429c87924"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const listingsCol = collection(db, "listings");

const CATEGORY_LABELS = {
  all: "All Businesses",
  accessories: "Accessories",
  retail: "Retail & Shopping",
  food: "Food & Catering",
  catering: "Catering",
  construction: "Construction & Trades",
  beauty: "Beauty & Wellness",
  auto: "Auto & Transport",
  tech: "IT & Digital",
  professional: "Finance & Legal",
  health: "Health & Fitness",
  education: "Education & Childcare",
  events: "Events & Media",
  property: "Real Estate & Property",
  agriculture: "Agriculture & Manufacturing",
  clothing: "Clothing",
  "detergents and cleaning": "Detergents & Cleaning"
};

// Optional fallback photos shown only when a listing has no uploaded image
const CATEGORY_DEFAULT_IMAGES = {
  clothing:
    "https://ksfglobal-media.s3.eu-north-1.amazonaws.com/uploads/2023/11/burgess-milner-OYYE4g-I5ZQ-unsplash-scaled.jpg"
};

let listings = [];
let activeCategory = "all";
let isAdminUnlocked = false;

// DOM References
const categoryButtonsContainer = document.getElementById("categoryButtons");
const adsGrid = document.getElementById("adsGrid");
const emptyState = document.getElementById("emptyState");

const adminEmailInput = document.getElementById("adminEmailInput");
const codeInput = document.getElementById("codeInput");
const unlockBtn = document.getElementById("unlockBtn");
const logoutBtn = document.getElementById("logoutBtn");
const statusMsg = document.getElementById("status-msg");
const postAdForm = document.getElementById("postAdForm");
const formHeading = document.getElementById("formHeading");
const editBizId = document.getElementById("editBizId");
const bizName = document.getElementById("bizName");
const bizCategory = document.getElementById("bizCategory");
const bizPhone = document.getElementById("bizPhone");
const bizEmail = document.getElementById("bizEmail");
const bizLocation = document.getElementById("bizLocation");
const bizFacebook = document.getElementById("bizFacebook");
const bizInstagram = document.getElementById("bizInstagram");
const bizTiktok = document.getElementById("bizTiktok");
const bizStartDate = document.getElementById("bizStartDate");
const bizImage = document.getElementById("bizImage");
const imageLabel = document.getElementById("imageLabel");
const bizDesc = document.getElementById("bizDesc");
const bizTestimonial = document.getElementById("bizTestimonial");
const submitBtn = document.getElementById("submitBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const footerAdminLink = document.getElementById("footerAdminLink");

// Legal Popup Modal References
const legalModal = document.getElementById("legalModal");
const closeLegalModalBtn = document.getElementById("closeLegalModal");
const openLegalModalLinks = document.querySelectorAll(".open-legal-modal");

function openLegalModal(e) {
  if (e) e.preventDefault();
  if (!legalModal) return;
  legalModal.classList.add("open");
  closeLegalModalBtn?.focus();
}

function closeLegalModal() {
  if (!legalModal) return;
  legalModal.classList.remove("open");
}

openLegalModalLinks.forEach((link) => {
  link.addEventListener("click", openLegalModal);
});

closeLegalModalBtn?.addEventListener("click", closeLegalModal);

legalModal?.addEventListener("click", (event) => {
  if (event.target === legalModal) {
    closeLegalModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && legalModal?.classList.contains("open")) {
    closeLegalModal();
  }
});

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  if (bizStartDate && !bizStartDate.value) {
    bizStartDate.value = getTodayDateString();
  }
  setAdminFormVisible(false);
  subscribeToListings();
});

function getTodayDateString() {
  return new Date().toISOString().split("T")[0];
}

// Real-time Firestore Subscription
function subscribeToListings() {
  const q = query(listingsCol, orderBy("createdAt", "desc"));
  onSnapshot(
    q,
    (snapshot) => {
      listings = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data()
      }));
      renderListings();
    },
    (err) => {
      console.error("Failed to load listings from Firestore:", err);
      showStatus("Could not load listings from database.", "#dc2626");
    }
  );
}

// Auth State Listener
onAuthStateChanged(auth, (user) => {
  isAdminUnlocked = Boolean(user);
  setAdminFormVisible(isAdminUnlocked);

  if (unlockBtn) unlockBtn.style.display = isAdminUnlocked ? "none" : "inline-block";
  if (logoutBtn) logoutBtn.style.display = isAdminUnlocked ? "inline-block" : "none";
  if (codeInput) codeInput.style.display = isAdminUnlocked ? "none" : "inline-block";
  if (adminEmailInput) adminEmailInput.style.display = isAdminUnlocked ? "none" : "inline-block";

  if (isAdminUnlocked) {
    showStatus(`Signed in as ${user.email}.`, "#059669");
  } else {
    resetForm();
  }

  renderListings();
});

function normalizePhone(rawPhone) {
  const digits = (rawPhone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("27")) return digits;
  if (digits.startsWith("0")) return "27" + digits.slice(1);
  return digits;
}

function normalizeEmail(rawEmail) {
  const trimmed = (rawEmail || "").trim();
  if (!trimmed) return "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : "";
}

function normalizeHttpUrl(rawUrl) {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "";
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    return "";
  }
  return "";
}

function showStatus(message, color = "#0f172a") {
  if (!statusMsg) return;
  statusMsg.textContent = message;
  statusMsg.style.color = color;
}

function setAdminFormVisible(visible) {
  if (!postAdForm) return;
  postAdForm.style.display = visible ? "block" : "none";
}

// Category Filtering
categoryButtonsContainer?.addEventListener("click", (event) => {
  const btn = event.target.closest(".cat-btn");
  if (!btn) return;

  activeCategory = btn.dataset.cat || "all";

  categoryButtonsContainer.querySelectorAll(".cat-btn").forEach((b) => {
    b.classList.toggle("active", b === btn);
  });

  renderListings();
});

// Render Listings Grid
function renderListings() {
  const filtered =
    activeCategory === "all"
      ? listings
      : listings.filter((item) => item.category === activeCategory);

  adsGrid.innerHTML = "";

  if (filtered.length === 0) {
    emptyState.style.display = "block";
    return;
  }

  emptyState.style.display = "none";

  filtered.forEach((biz) => {
    const card = document.createElement("article");
    card.className = "card";

    const contentWrap = document.createElement("div");

    const fallbackImg = CATEGORY_DEFAULT_IMAGES[biz.category] || "";
    const displayImgSrc = biz.image || fallbackImg;
    const isSampleImage = !biz.image && Boolean(fallbackImg);

    if (displayImgSrc) {
      const imgWrap = document.createElement("div");
      imgWrap.className = "card-img-wrap";

      const img = document.createElement("img");
      img.src = displayImgSrc;
      img.alt = isSampleImage
        ? `Sample ${CATEGORY_LABELS[biz.category] || biz.category} photo for ${biz.name}`
        : `${biz.name} logo or photo`;
      img.className = "card-img";
      imgWrap.appendChild(img);

      if (isSampleImage) {
        const sampleTag = document.createElement("span");
        sampleTag.className = "sample-photo-tag";
        sampleTag.textContent = "Sample category photo";
        imgWrap.appendChild(sampleTag);
      }

      contentWrap.appendChild(imgWrap);
    }

    const cardTop = document.createElement("div");
    cardTop.className = "card-top";

    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = CATEGORY_LABELS[biz.category] || biz.category;
    cardTop.appendChild(badge);

    if (isAdminUnlocked) {
      const adminActions = document.createElement("div");
      adminActions.className = "admin-card-actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "edit-btn";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => startEditListing(biz.id));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "delete-btn";
      deleteBtn.textContent = "Remove";
      deleteBtn.addEventListener("click", () => deleteListing(biz.id));

      adminActions.append(editBtn, deleteBtn);
      cardTop.appendChild(adminActions);
    }

    const title = document.createElement("h3");
    title.textContent = biz.name;

    const desc = document.createElement("p");
    desc.textContent = biz.description;

    contentWrap.append(cardTop, title, desc);

    const testimonialText = (biz.testimonial || "").trim();
    if (testimonialText) {
      const testimonialBox = document.createElement("div");
      testimonialBox.className = "testimonial-box";

      const testimonialHeading = document.createElement("div");
      testimonialHeading.className = "testimonial-label";
      testimonialHeading.textContent = "💬 Testimonial";

      const testimonialQuote = document.createElement("p");
      testimonialQuote.className = "testimonial-text";
      testimonialQuote.textContent = testimonialText;

      testimonialBox.append(testimonialHeading, testimonialQuote);
      contentWrap.appendChild(testimonialBox);
    }

    const contactBox = document.createElement("div");
    contactBox.className = "contact-box";

    const locationLine = document.createElement("div");
    locationLine.textContent = `📍 ${biz.location}`;
    contactBox.appendChild(locationLine);

    const waDigits = normalizePhone(biz.phone);
    if (waDigits) {
      const phoneLine = document.createElement("div");
      const telLink = document.createElement("a");
      telLink.href = `tel:${biz.phone.trim()}`;
      telLink.textContent = `📞 ${biz.phone.trim()}`;

      const sep = document.createTextNode(" · ");

      const waLink = document.createElement("a");
      waLink.href = `https://wa.me/${waDigits}?text=${encodeURIComponent(
        `Hi ${biz.name}, I saw your business on Biz ShoutOut.`
      )}`;
      waLink.target = "_blank";
      waLink.rel = "noopener";
      waLink.textContent = "💬 WhatsApp";

      phoneLine.append(telLink, sep, waLink);
      contactBox.appendChild(phoneLine);
    }

    const emailAddr = normalizeEmail(biz.email);
    if (emailAddr) {
      const emailLine = document.createElement("div");
      const mailLink = document.createElement("a");
      mailLink.href = `mailto:${emailAddr}`;
      mailLink.className = "email-link";
      mailLink.textContent = `✉️ ${emailAddr}`;
      emailLine.appendChild(mailLink);
      contactBox.appendChild(emailLine);
    }

    const socialLinks = [];
    const fbUrl = normalizeHttpUrl(biz.facebookUrl);
    const igUrl = normalizeHttpUrl(biz.instagramUrl);
    const ttUrl = normalizeHttpUrl(biz.tiktokUrl);

    if (fbUrl) {
      const fbLink = document.createElement("a");
      fbLink.href = fbUrl;
      fbLink.target = "_blank";
      fbLink.rel = "noopener";
      fbLink.className = "fb-link";
      fbLink.textContent = "👍 Facebook";
      socialLinks.push(fbLink);
    }

    if (igUrl) {
      const igLink = document.createElement("a");
      igLink.href = igUrl;
      igLink.target = "_blank";
      igLink.rel = "noopener";
      igLink.className = "ig-link";
      igLink.textContent = "📸 Instagram";
      socialLinks.push(igLink);
    }

    if (ttUrl) {
      const ttLink = document.createElement("a");
      ttLink.href = ttUrl;
      ttLink.target = "_blank";
      ttLink.rel = "noopener";
      ttLink.className = "tt-link";
      ttLink.textContent = "🎵 TikTok";
      socialLinks.push(ttLink);
    }

    if (socialLinks.length > 0) {
      const socialLine = document.createElement("div");
      socialLinks.forEach((node, index) => {
        if (index > 0) {
          socialLine.appendChild(document.createTextNode(" · "));
        }
        socialLine.appendChild(node);
      });
      contactBox.appendChild(socialLine);
    }

    card.append(contentWrap, contactBox);
    adsGrid.appendChild(card);
  });
}

// Admin Unlock / Sign Out
async function handleUnlock() {
  const email = (adminEmailInput?.value || "").trim();
  const password = codeInput?.value || "";

  if (!email || !password) {
    showStatus("Enter your admin email and password.", "#dc2626");
    return;
  }

  try {
    showStatus("Signing in...", "#0f172a");
    await signInWithEmailAndPassword(auth, email, password);
    if (codeInput) codeInput.value = "";
  } catch (err) {
    console.error("Admin sign-in error:", err);
    showStatus("Invalid email or password.", "#dc2626");
  }
}

async function handleLogout() {
  try {
    await signOut(auth);
    showStatus("Signed out.", "#0f172a");
  } catch (err) {
    console.error("Sign-out error:", err);
    showStatus("Could not sign out.", "#dc2626");
  }
}

unlockBtn?.addEventListener("click", handleUnlock);
logoutBtn?.addEventListener("click", handleLogout);
codeInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    handleUnlock();
  }
});

footerAdminLink?.addEventListener("click", () => {
  setTimeout(() => codeInput?.focus(), 150);
});

// Image File Reader (compressed to keep Firestore document size small)
function readImageAsCompressedDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    if (file.size > 3 * 1024 * 1024) {
      reject(new Error("Please choose an image under 3 MB."));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 800;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.onerror = () => reject(new Error("Could not load image file."));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

// Create / Update Listing in Firestore
postAdForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!isAdminUnlocked) {
    showStatus("Sign in as admin first to publish listings.", "#dc2626");
    return;
  }

  const editingId = editBizId.value.trim();
  const existingItem = editingId
    ? listings.find((item) => item.id === editingId)
    : null;

  let imageData = existingItem ? existingItem.image || null : null;
  const selectedFile = bizImage.files && bizImage.files[0];

  if (selectedFile) {
    try {
      imageData = await readImageAsCompressedDataUrl(selectedFile);
    } catch (err) {
      showStatus(err.message, "#dc2626");
      return;
    }
  }

  const payload = {
    name: bizName.value.trim(),
    category: bizCategory.value,
    phone: bizPhone.value.trim(),
    email: normalizeEmail(bizEmail?.value || ""),
    location: bizLocation.value.trim(),
    facebookUrl: normalizeHttpUrl(bizFacebook?.value || ""),
    instagramUrl: normalizeHttpUrl(bizInstagram?.value || ""),
    tiktokUrl: normalizeHttpUrl(bizTiktok?.value || ""),
    startDate: bizStartDate.value,
    description: bizDesc.value.trim(),
    testimonial: (bizTestimonial?.value || "").trim(),
    image: imageData
  };

  try {
    if (existingItem) {
      await updateDoc(doc(db, "listings", editingId), payload);
      showStatus(`Updated "${payload.name}".`, "#059669");
    } else {
      await addDoc(listingsCol, {
        ...payload,
        createdAt: Date.now()
      });
      showStatus(`Published "${payload.name}".`, "#059669");
    }
    resetForm();
  } catch (err) {
    console.error("Failed to save listing:", err);
    showStatus("Failed to save listing to Firestore.", "#dc2626");
  }
});

function startEditListing(id) {
  if (!isAdminUnlocked) return;
  const item = listings.find((entry) => entry.id === id);
  if (!item) return;

  editBizId.value = item.id;
  bizName.value = item.name;
  bizCategory.value = item.category;
  bizPhone.value = item.phone;
  if (bizEmail) bizEmail.value = item.email || "";
  bizLocation.value = item.location;
  if (bizFacebook) bizFacebook.value = item.facebookUrl || "";
  if (bizInstagram) bizInstagram.value = item.instagramUrl || "";
  if (bizTiktok) bizTiktok.value = item.tiktokUrl || "";
  bizStartDate.value = item.startDate || "";
  bizDesc.value = item.description;
  if (bizTestimonial) bizTestimonial.value = item.testimonial || "";
  bizImage.value = "";

  formHeading.textContent = `Edit Listing: ${item.name}`;
  submitBtn.textContent = "Save Changes";
  cancelEditBtn.style.display = "inline-block";
  imageLabel.textContent = item.image
    ? "Replace Business Logo or Photo (Leave empty to keep current):"
    : "Business Logo or Photo (Optional, Max 1 pic):";

  postAdForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteListing(id) {
  if (!isAdminUnlocked) return;
  const target = listings.find((entry) => entry.id === id);
  if (!target) return;

  if (!window.confirm(`Remove "${target.name}"?`)) return;

  try {
    await deleteDoc(doc(db, "listings", id));
    if (editBizId.value === id) {
      resetForm();
    }
    showStatus(`Removed "${target.name}".`, "#0f172a");
  } catch (err) {
    console.error("Failed to remove listing:", err);
    showStatus("Could not remove listing.", "#dc2626");
  }
}

function resetForm() {
  postAdForm.reset();
  editBizId.value = "";
  formHeading.textContent = "Add Approved Business Listing";
  submitBtn.textContent = "Publish Business Listing";
  cancelEditBtn.style.display = "none";
  imageLabel.textContent = "Business Logo or Photo (Optional, Max 1 pic):";
  if (bizStartDate) {
    bizStartDate.value = getTodayDateString();
  }
}

cancelEditBtn?.addEventListener("click", resetForm);
