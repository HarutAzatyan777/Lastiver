import { useState, useEffect, useRef, useCallback } from "react";
import {
  collection,
  getDocs,
  query,
  orderBy,
  doc,
  getDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import "../styles/QrMenuPage.css";
import Nav from "../components/Nav";
import ScrollToTop from "../components/ScrollToTop";
import Skeleton from "./Skeleton";
import {
  FaChevronDown,
  FaChevronUp,
  FaBed,
  FaMountain,
  FaSwimmer,
  FaUtensils,
  FaCamera,
  FaMapMarkerAlt,
  FaMobileAlt,
  FaTimes,
} from "react-icons/fa";

/* ----- Օգնական ֆունկցիա slugify-ի համար ----- */
function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-") // Բոլոր բացատները փոխում ենք -
    .replace(/[^\p{L}\p{N}-]+/gu, "") // Թույլատրում ենք միայն տառեր (L), թվեր (N), և - նշանը
    .replace(/--+/g, "-"); // Երկուից ավել - վերացնում ենք
}

/* ----- Օգնական ֆունկցիա վավեր նկարի URL ստուգելու համար ----- */
function hasValidImageUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") || trimmed.startsWith("data:image/")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/* ----- Օգնական ֆունկցիա տեքստային քարտի մոտավոր տողերի քանակի համար ----- */
function estimateTextCardLines(item) {
  const hyLines = item?.nameHy
    ? Math.ceil(item.nameHy.trim().length / 15)
    : 0;
  const enLines = item?.nameEn
    ? Math.ceil(item.nameEn.trim().length / 20)
    : 0;
  const ruLines = item?.nameRu
    ? Math.ceil(item.nameRu.trim().length / 20)
    : 0;
  const priceLines = item?.price
    ? Math.ceil(`${item.price} AMD`.length / 16)
    : 1;
  return hyLines + enLines + ruLines + priceLines;
}

/* ----- MenuSection Subcomponent ----- */
function MenuSection({ section, index, onPreviewImage }) {
  const sectionId = slugify(section.category);
  const [isExpanded, setIsExpanded] = useState(false);
  const [failedImageKeys, setFailedImageKeys] = useState(() => new Set());

  const handleImageError = useCallback((itemKey) => {
    setFailedImageKeys((prev) => {
      if (prev.has(itemKey)) return prev;
      const next = new Set(prev);
      next.add(itemKey);
      return next;
    });
  }, []);

  const ITEMS_LIMIT = 4; // Ցուցադրվող ապրանքների քանակը մինչև «Տեսնել ավելին»
  const rawItems = section.items || [];
  const indexedEntries = rawItems.map((item, origIdx) => {
    const itemKey = `${section.id || sectionId}-${origIdx}`;
    const hasImage =
      hasValidImageUrl(item?.imageUrl) && !failedImageKeys.has(itemKey);
    return { item, itemKey, hasImage };
  });

  // Public display order only: items with valid images first, then text-only items,
  // preserving original relative order within each group.
  const sortedEntries = [
    ...indexedEntries.filter((entry) => entry.hasImage),
    ...indexedEntries.filter((entry) => !entry.hasImage),
  ];

  const hasMore = sortedEntries.length > ITEMS_LIMIT;
  const visibleEntries = isExpanded
    ? sortedEntries
    : sortedEntries.slice(0, ITEMS_LIMIT);

  const imageEntries = visibleEntries.filter((entry) => entry.hasImage);
  const textOnlyEntries = visibleEntries.filter((entry) => !entry.hasImage);

  // Pair an odd final image card with 1 or 2 compact text-only cards in the adjacent column.
  // When no text-only cards exist, keep the odd image card at its normal single-column width.
  const hasMixedRow =
    imageEntries.length % 2 === 1 && textOnlyEntries.length > 0;
  const pairedImageEntries = hasMixedRow
    ? imageEntries.slice(0, -1)
    : imageEntries;
  const orphanImageEntry = hasMixedRow
    ? imageEntries[imageEntries.length - 1]
    : null;

  let sideTextCount = 0;
  if (hasMixedRow) {
    if (textOnlyEntries.length >= 2) {
      const firstLines = estimateTextCardLines(textOnlyEntries[0].item);
      const secondLines = estimateTextCardLines(textOnlyEntries[1].item);
      const canFitTwo =
        firstLines <= 7 && secondLines <= 7 && firstLines + secondLines <= 12;
      sideTextCount = canFitTwo ? 2 : 1;
    } else {
      sideTextCount = 1;
    }
  }

  const sideTextEntries = hasMixedRow
    ? textOnlyEntries.slice(0, sideTextCount)
    : [];
  const remainingTextEntries = hasMixedRow
    ? textOnlyEntries.slice(sideTextCount)
    : textOnlyEntries;

  const renderImageCardContent = ({ item, itemKey }) => {
    const itemTitle =
      item.nameHy || item.nameEn || item.nameRu || "Menu item";
    const imageSrc = item.imageUrl.trim();
    return (
      <>
        <button
          type="button"
          className="qr-menu-item-media-btn"
          onClick={(e) =>
            onPreviewImage({ ...item, imageUrl: imageSrc }, e.currentTarget)
          }
          aria-label={`View larger photo of ${itemTitle}`}
        >
          <img
            src={imageSrc}
            alt={itemTitle}
            className="qr-menu-item-image"
            loading="lazy"
            decoding="async"
            onError={() => handleImageError(itemKey)}
          />
        </button>
        <div className="qr-menu-item-body">
          <div className="item-name-block">
            {item.nameHy && <h4 className="item-name-hy">{item.nameHy}</h4>}
            {item.nameEn && <p className="item-name-en">{item.nameEn}</p>}
            {item.nameRu && <p className="item-name-ru">{item.nameRu}</p>}
          </div>
          <div className="qr-menu-item-footer">
            <strong className="item-price">{item.price} AMD</strong>
          </div>
        </div>
      </>
    );
  };

  const renderTextCardBody = (item) => (
    <div className="qr-menu-item-body">
      <div className="item-name-block">
        {item.nameHy && <h4 className="item-name-hy">{item.nameHy}</h4>}
        {item.nameEn && <p className="item-name-en">{item.nameEn}</p>}
        {item.nameRu && <p className="item-name-ru">{item.nameRu}</p>}
      </div>
      <div className="qr-menu-item-footer">
        <strong className="item-price">{item.price} AMD</strong>
      </div>
    </div>
  );

  return (
    <div
      id={sectionId}
      className="menu-section-container"
      style={{ marginBottom: "2rem" }}
    >
      <div className="qr-menu-section-title">
        <img
          src={section.iconUrl || "/icon.png"}
          alt="Category Icon"
          className="section-icon"
          style={{ mixBlendMode: "multiply" }}
        />
        <span className="section-title-text">
          {section.category}
          {section.categoryEn && (
            <span
              style={{
                fontSize: "0.8em",
                color: "#666",
                marginLeft: "8px",
                fontWeight: "normal",
              }}
            >
              / {section.categoryEn}
            </span>
          )}
          {section.categoryRu && (
            <span
              style={{
                fontSize: "0.8em",
                color: "#666",
                marginLeft: "8px",
                fontWeight: "normal",
              }}
            >
              / {section.categoryRu}
            </span>
          )}
        </span>
      </div>

      <div
        className="qr-menu-section fade-in"
        style={{
          animationDelay: `${index * 100}ms`,
          background: section.itemsBackgroundUrl ? "#1a1a20" : undefined,
          color: section.itemsBackgroundUrl ? "#fff" : "inherit",
          borderRadius: "16px",
          boxShadow: section.itemsBackgroundUrl
            ? "0 8px 20px rgba(0,0,0,0.3)"
            : "none",
          overflow: "hidden", // Որպեսզի նկարը չանցնի կլորացված անկյուններից
          position: "relative",
          marginBottom: 0,
        }}
      >
        {/* Ֆիքսված բարձրությամբ ֆոնային նկար, որը չի լոճվի (zoom) ավելին բացելիս */}
        {section.itemsBackgroundUrl && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "450px", // Նկարը մնում է 450px բարձրության վրա
              backgroundImage: `linear-gradient(to bottom, rgba(26,26,32,0.2) 0%, rgba(26,26,32,0.8) 75%, #1a1a20 100%), url("${section.itemsBackgroundUrl}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              zIndex: 0,
              pointerEvents: "none",
            }}
          />
        )}

        {/* Պարունակությունը դնում ենք relative, որպեսզի նկարի վրայով երևա */}
        <div style={{ position: "relative", zIndex: 1 }}>
          <div className="qr-menu-section-grids">
            {pairedImageEntries.length > 0 && (
              <ul className="qr-menu-items qr-menu-items--images">
                {pairedImageEntries.map((entry) => (
                  <li
                    key={entry.itemKey}
                    className="qr-menu-item qr-menu-item--with-image"
                  >
                    {renderImageCardContent(entry)}
                  </li>
                ))}
              </ul>
            )}

            {orphanImageEntry && (
              <div className="qr-menu-mixed-row">
                <article
                  key={orphanImageEntry.itemKey}
                  className="qr-menu-item qr-menu-item--with-image"
                >
                  {renderImageCardContent(orphanImageEntry)}
                </article>
                <ul className="qr-menu-side-stack">
                  {sideTextEntries.map(({ item, itemKey }) => (
                    <li
                      key={itemKey}
                      className="qr-menu-item qr-menu-item--text-only qr-menu-item--side-card"
                    >
                      {renderTextCardBody(item)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {remainingTextEntries.length > 0 && (
              <ul className="qr-menu-items qr-menu-items--text-only">
                {remainingTextEntries.map(({ item, itemKey }, idx) => {
                  const isSingleFinalRow =
                    remainingTextEntries.length % 2 === 1 &&
                    idx === remainingTextEntries.length - 1;
                  return (
                    <li
                      key={itemKey}
                      className={`qr-menu-item qr-menu-item--text-only${
                        isSingleFinalRow ? " qr-menu-item--full-row" : ""
                      }`}
                    >
                      {renderTextCardBody(item)}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {hasMore && (
            <div
              style={{
                textAlign: "center",
                marginTop: "14px",
                paddingBottom: "6px",
              }}
            >
              <button
                type="button"
                className={`expand-btn ${!isExpanded ? "pulse" : ""}`}
                onClick={() => setIsExpanded(!isExpanded)}
                style={{
                  backgroundColor: "rgba(255, 255, 255, 0.9)",
                  color: "#333",
                  border: "none",
                  padding: "10px",
                  borderRadius: "50%",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  transition: "background 0.3s ease",
                }}
                title={isExpanded ? "Փակել" : "Տեսնել ավելին"}
                aria-label={isExpanded ? "Փակել" : "Տեսնել ավելին"}
              >
                {isExpanded ? (
                  <FaChevronUp size={20} />
                ) : (
                  <FaChevronDown size={20} />
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ----- Main Component ----- */
export default function QrMenuPage() {
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(true);
  const [globalTopImage, setGlobalTopImage] = useState("");
  const [globalLogo, setGlobalLogo] = useState("");
  const [previewItem, setPreviewItem] = useState(null);
  const lastFocusedRef = useRef(null);
  const closeButtonRef = useRef(null);

  const openPreview = useCallback((item, triggerEl) => {
    lastFocusedRef.current = triggerEl || document.activeElement;
    setPreviewItem(item);
  }, []);

  const closePreview = useCallback(() => {
    setPreviewItem(null);
    if (lastFocusedRef.current && typeof lastFocusedRef.current.focus === "function") {
      lastFocusedRef.current.focus();
    }
  }, []);

  useEffect(() => {
    if (!previewItem) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        closePreview();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [previewItem, closePreview]);

  const categorySlugs = [];
  const seenCategories = new Set();
  menu.forEach((s) => {
    if (!seenCategories.has(s.category)) {
      seenCategories.add(s.category);
      categorySlugs.push({
        name: s.category,
        slug: slugify(s.category),
        iconUrl: s.iconUrl,
      });
    }
  });

  useEffect(() => {
    // Էջը թարմացնելիս (refresh) ավտոմատ բարձրանալ ամենավերև
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    window.scrollTo(0, 0);

    const fetchMenu = async () => {
      try {
        const q = query(collection(db, "menu"), orderBy("order"));
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setMenu(data);
      } catch (error) {
        console.error("Չհաջողվեց բեռնել մենյուն։", error);
      } finally {
        setLoading(false);
      }
    };

    const fetchSettings = async () => {
      try {
        const docSnap = await getDoc(doc(db, "settings", "global"));
        if (docSnap.exists()) {
          const data = docSnap.data();
          setGlobalTopImage(data.topImageUrl || "");
          setGlobalLogo(data.logoUrl || "");
        }
      } catch (e) {
        console.error("Չհաջողվեց բեռնել կարգավորումները։", e);
      }
    };

    Promise.all([fetchMenu(), fetchSettings()]);
  }, []);

  return (
    <div className="qr-menu-page">
      <div className="header-section">
        {globalTopImage && (
          <div className="top-banner-container">
            <img
              src={globalTopImage}
              alt="Top Banner"
              className="top-banner-image"
            />
          </div>
        )}
        <div className={`logo-container ${globalTopImage ? "overlapped" : ""}`}>
          <img
            src={globalLogo || "/logo.jpg"}
            alt="Lastiver Logo"
            className="main-logo"
          />
        </div>
        <p className="menu-credit">
          Digital menu by{" "}
          <a
            href="https://elyx.work"
            target="_blank"
            rel="noopener noreferrer"
            className="menu-credit-link"
          >
            ELYX
          </a>
        </p>
      </div>

      <Nav categories={categorySlugs} />

      {loading ? (
        <Skeleton />
      ) : menu.length === 0 ? (
        <p className="empty-state">
          Մենյուն դեռ դատարկ է։ Խնդրում ենք փորձել ավելի ուշ կամ կապվել մեզ հետ։
        </p>
      ) : (
        menu.map((section, index) => (
          <div key={section.id}>
            <MenuSection
              section={section}
              index={index}
              onPreviewImage={openPreview}
            />
            {section.intermediateImageUrl && (
              <div
                className="intermediate-image-container fade-in"
                style={{ textAlign: "center", margin: "20px 0" }}
              >
                <img
                  src={section.intermediateImageUrl}
                  alt="Intermediate Banner"
                  style={{
                    width: "100%",
                    height: "auto",
                    borderRadius: "16px",
                  }}
                />
              </div>
            )}
          </div>
        ))
      )}

      <div className="qr-menu-info">
        <p>Lastiver</p>
        <p>
          <em>
            <FaBed /> Comfortable stylish rooms
            <br />
            <FaMountain /> Stunning view
            <br />
            <FaSwimmer /> Heated outdoor pool
            <br />
            <FaUtensils /> Tasty restaurant
            <br />
            <FaCamera /> Armenian costumes
          </em>
        </p>
        <p>
          <strong>
            <FaMapMarkerAlt /> Yenoqavan &nbsp;&nbsp; <FaMobileAlt /> (+374) 33
            292 999
          </strong>
        </p>
        <ScrollToTop />
      </div>

      {previewItem && (
        <div
          className="image-lightbox-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="image-lightbox-title"
          onClick={closePreview}
        >
          <div
            className="image-lightbox-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              ref={closeButtonRef}
              className="image-lightbox-close"
              onClick={closePreview}
              aria-label="Close image preview"
            >
              <FaTimes size={18} aria-hidden="true" />
            </button>
            <img
              src={previewItem.imageUrl}
              alt={
                previewItem.nameHy ||
                previewItem.nameEn ||
                previewItem.nameRu ||
                "Menu item"
              }
              className="image-lightbox-img"
            />
            <div className="image-lightbox-caption">
              <div className="image-lightbox-titles">
                {previewItem.nameHy && (
                  <h3 id="image-lightbox-title" className="image-lightbox-name-hy">
                    {previewItem.nameHy}
                  </h3>
                )}
                {!previewItem.nameHy && (
                  <h3 id="image-lightbox-title" className="image-lightbox-name-hy">
                    {previewItem.nameEn || previewItem.nameRu || "Menu item"}
                  </h3>
                )}
                {(previewItem.nameEn || previewItem.nameRu) && (
                  <p className="image-lightbox-subtitles">
                    {[previewItem.nameEn, previewItem.nameRu]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
              {previewItem.price && (
                <strong className="image-lightbox-price">
                  {previewItem.price} AMD
                </strong>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
