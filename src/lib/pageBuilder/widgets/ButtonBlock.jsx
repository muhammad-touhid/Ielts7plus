// src/lib/pageBuilder/widgets/ButtonBlock.jsx
"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { useSession, signOut } from "next-auth/react";
import SignInModal from "@/components/common/SignInModal";
import { TEXT_SIZE_PRESETS, TEXT_ALIGN_PRESETS } from "../fields/flexibleSize";
import { responsiveField } from "../fields/responsiveField";
import { colorField, resolveColor, hexToRgba } from "../fields/colorField";
import { fontField, resolveFont } from "../fields/fontField";
import {
  borderFieldSet,
  borderDefaultProps,
  borderToEntries,
} from "../fields/borderFields";
import {
  ResponsiveStyle,
  alignToJustifyEntries,
} from "../fields/responsiveStyle";
import {
  spacingBoxField,
  spacingBoxToEntries,
} from "../fields/spacingBoxField";
import {
  hoverFieldSet,
  hoverDefaultProps,
  buildHoverCss,
} from "../fields/hoverField";
import {
  shadowField,
  shadowDefaultProps,
  resolveShadow,
} from "../fields/shadowField";
import { useThemeColors } from "../theme/ThemeColorsContext";

// One widget, two behaviors, switched by the `isAuthButton` toggle:
//
//   - OFF (default): a plain configurable button — real <Link href>,
//     full styling control (variant, font, colors, icon, padding,
//     border, shadow, hover).
//   - ON: session-aware. Logged out, same button styling but onClick
//     opens SignInModal instead of navigating. Logged in, swaps
//     entirely to an avatar+name trigger with a Dashboard/Sign Out
//     dropdown — structurally different from a text button, so that
//     state gets its own small extra fields (avatarColor, nameColor)
//     via resolveFields. On phones (below 768px) the name is hidden
//     and only the avatar shows.
//
// Field panel switching uses Puck's resolveFields API (v0.15+,
// confirmed against Puck's own docs/changelog) — href is hidden and
// dashboardLabel/signOutLabel/avatarColor/nameColor appear only when
// isAuthButton is checked.
//
// defaultProps includes ALL possible fields (auth ones too) regardless
// of isAuthButton's default value, so nothing is undefined the moment
// the toggle flips.
//
// Dropdown uses position:"fixed" computed from getBoundingClientRect()
// on click, not "absolute" — escapes a Section ancestor's hardcoded
// overflow:"hidden", same reasoning as Menu's dropdown.
//
// SCROLL COLORS: like Menu, the Button detects scrolling ITSELF
// (window scroll listener) and swaps to the "after scroll" text /
// background / border colors. It does not depend on a parent Section
// setting CSS variables (the "Inherit" preset still works for
// backwards compatibility).

// colorField's presets are stored as {type:"custom", value:"..."}
// (colorField always wraps preset selections in this shape), NOT the
// plain string — comparing the raw prop directly against "inherit"
// silently fails and falls through to resolveColor(), which returns
// the literal CSS keyword `inherit` (valid CSS, but "inherit from
// parent element" — an unrelated mechanism from the intended CSS
// variable) instead of ever reading the variable. Module-scoped so
// both ButtonRender and ButtonBlockRender (the logged-in branch) can
// use these.
function isInheritColor(v) {
  return (
    v === "inherit" || (v && typeof v === "object" && v.value === "inherit")
  );
}

// "Same as normal" preset for the after-scroll color fields.
function isSameColor(v) {
  return !v || v === "same" || (typeof v === "object" && v.value === "same");
}

// Tracks whether the page has been scrolled past `threshold` px. Uses
// the element's own window so it also works inside Puck's editor
// iframe, and runs once on mount so a page that loads already
// scrolled (refresh mid-page) gets the right color. `rerunKey` lets
// the caller re-attach when the ref'd element appears later (e.g.
// logged-out -> logged-in swap).
function useScrolled(ref, threshold, rerunKey) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const win = ref.current?.ownerDocument?.defaultView || window;
    const limit = Number(threshold) || 0;
    const onScroll = () => setScrolled(win.scrollY > limit);
    onScroll();
    win.addEventListener("scroll", onScroll, { passive: true });
    return () => win.removeEventListener("scroll", onScroll);
  }, [ref, threshold, rerunKey]);
  return scrolled;
}

function buttonFieldSet({ hideHref = false } = {}) {
  return {
    text: { type: "text", label: "Button Text" },
    ...(hideHref ? {} : { href: { type: "text", label: "Link URL" } }),
    variant: {
      type: "radio",
      label: "Fill",
      options: [
        { label: "Filled", value: "filled" },
        {
          label: "Transparent (use border below for outline)",
          value: "transparent",
        },
      ],
    },
    font: fontField("Font", "button"),
    bgColor: colorField("Background Color", [
      { label: "Brand blue", value: "#2563eb" },
      { label: "Dark", value: "#111827" },
      { label: "White", value: "#ffffff" },
      { label: "Emerald", value: "#10b981" },
    ]),
    bgOpacity: {
      type: "select",
      label: "Background Opacity",
      options: [
        { label: "100%", value: "100" },
        { label: "75%", value: "75" },
        { label: "50%", value: "50" },
        { label: "25%", value: "25" },
        { label: "10%", value: "10" },
      ],
    },
    textColor: colorField("Text Color", [
      {
        label: "Inherit (follows parent Section's scroll color)",
        value: "inherit",
      },
      { label: "White", value: "#ffffff" },
      { label: "Brand blue", value: "#2563eb" },
      { label: "Dark", value: "#111827" },
    ]),
    scrolledTextColor: colorField("Text Color (after scroll)", [
      { label: "Same as normal", value: "same" },
      { label: "White", value: "#ffffff" },
      { label: "Brand blue", value: "#2563eb" },
      { label: "Dark", value: "#111827" },
    ]),
    scrolledBgColor: colorField("Background Color (after scroll)", [
      { label: "Same as normal", value: "same" },
      { label: "Brand blue", value: "#2563eb" },
      { label: "Dark", value: "#111827" },
      { label: "White", value: "#ffffff" },
      { label: "Emerald", value: "#10b981" },
    ]),
    scrolledBorderColor: colorField("Border Color (after scroll)", [
      { label: "Same as normal", value: "same" },
      { label: "Brand blue", value: "#2563eb" },
      { label: "Dark", value: "#111827" },
      { label: "White", value: "#ffffff" },
    ]),
    scrollThreshold: {
      type: "number",
      label: "Scroll distance before color changes (px)",
      min: 0,
    },
    weight: {
      type: "select",
      label: "Font Weight",
      options: [
        { label: "Normal", value: "font-normal" },
        { label: "Medium", value: "font-medium" },
        { label: "Bold", value: "font-bold" },
        { label: "Extra Bold", value: "font-extrabold" },
      ],
    },
    textCase: {
      type: "select",
      label: "Text Case",
      options: [
        { label: "None", value: "none" },
        { label: "UPPERCASE", value: "uppercase" },
        { label: "lowercase", value: "lowercase" },
        { label: "Capitalize", value: "capitalize" },
      ],
    },
    icon: {
      type: "text",
      label: "Icon Class (blank = no icon, e.g. ti-arrow-right)",
    },
    iconPosition: {
      type: "radio",
      label: "Icon Position",
      options: [
        { label: "Left", value: "left" },
        { label: "Right", value: "right" },
      ],
    },
    width: {
      type: "radio",
      label: "Width",
      options: [
        { label: "Auto", value: "inline-block" },
        { label: "Full width", value: "block w-full text-center" },
      ],
    },
    size: responsiveField("Text Size", TEXT_SIZE_PRESETS),
    align: responsiveField("Alignment", TEXT_ALIGN_PRESETS),
    padding: spacingBoxField("Padding"),
    margin: spacingBoxField("Margin"),
    ...borderFieldSet(),
    shadow: shadowField(),
    ...hoverFieldSet(),
  };
}

function buttonDefaultProps() {
  return {
    text: "Get Started",
    href: "/",
    variant: "filled",
    font: { type: "theme", token: "button" },
    bgColor: "#2563eb",
    bgOpacity: "100",
    textColor: "#ffffff",
    scrolledTextColor: "same",
    scrolledBgColor: "same",
    scrolledBorderColor: "same",
    scrollThreshold: 10,
    weight: "font-medium",
    textCase: "none",
    icon: "",
    iconPosition: "right",
    width: "inline-block",
    size: { desktop: "1rem" },
    align: { desktop: "left" },
    padding: {
      top: { desktop: "12" },
      right: { desktop: "24" },
      bottom: { desktop: "12" },
      left: { desktop: "24" },
      linked: false,
      unit: "px",
    },
    margin: {
      top: { desktop: "0" },
      right: { desktop: "0" },
      bottom: { desktop: "0" },
      left: { desktop: "0" },
      linked: false,
      unit: "px",
    },
    ...borderDefaultProps(),
    ...hoverDefaultProps(),
    ...shadowDefaultProps(),
  };
}

// as: "link" (real navigation) | "button" (onClick, e.g. opening a modal)
function ButtonRender({
  id,
  text,
  href,
  as = "link",
  onClick,
  variant,
  font,
  bgColor,
  bgOpacity,
  textColor,
  scrolledTextColor,
  scrolledBgColor,
  scrolledBorderColor,
  scrollThreshold = 10,
  weight,
  textCase,
  icon,
  iconPosition,
  width,
  size,
  align,
  padding,
  margin,
  borderWidth,
  borderStyle,
  borderColor,
  borderRadius,
  hoverEnabled,
  hoverBgColor,
  hoverTextColor,
  hoverBorderColor,
  hoverOpacity,
  hoverScale,
  hoverTranslateX,
  hoverTranslateY,
  hoverRotate,
  hoverShadow,
  hoverGrayscaleToColor,
  hoverTransitionMs,
  shadow,
}) {
  const { themeColors, themeFonts } = useThemeColors();
  const wrapRef = useRef(null);
  const scrolled = useScrolled(wrapRef, scrollThreshold, as);
  const scopedClass = `pb-button-${id}`;

  const activeBgColor =
    scrolled && !isSameColor(scrolledBgColor) ? scrolledBgColor : bgColor;
  const activeTextColor =
    scrolled && !isSameColor(scrolledTextColor) ? scrolledTextColor : textColor;
  const activeBorderColor =
    scrolled && !isSameColor(scrolledBorderColor)
      ? scrolledBorderColor
      : borderColor;

  const resolvedBgHex = resolveColor(activeBgColor, themeColors);
  const resolvedTextHex = isInheritColor(activeTextColor)
    ? "var(--pb-scroll-text-color, #ffffff)"
    : resolveColor(activeTextColor, themeColors);
  const resolvedBg =
    variant === "filled"
      ? hexToRgba(resolvedBgHex, parseInt(bgOpacity, 10))
      : "transparent";
  const resolvedFont = resolveFont(font, themeFonts);

  const hoverCss = buildHoverCss(
    scopedClass,
    {
      hoverEnabled,
      hoverBgColor,
      hoverTextColor,
      hoverBorderColor,
      hoverOpacity,
      hoverScale,
      hoverTranslateX,
      hoverTranslateY,
      hoverRotate,
      hoverShadow,
      hoverGrayscaleToColor,
      hoverTransitionMs,
    },
    themeColors,
  );

  const sharedClassName = `${width} ${weight} ${scopedClass} inline-flex items-center justify-center gap-2`;
  const sharedStyle = {
    backgroundColor: resolvedBg,
    color: resolvedTextHex,
    textTransform: textCase,
    fontFamily: resolvedFont ? `'${resolvedFont}', sans-serif` : undefined,
    boxShadow: resolveShadow(shadow) || undefined,
  };
  const content = (
    <>
      {icon && iconPosition === "left" && <i className={`ti ${icon}`} />}
      {text}
      {icon && iconPosition === "right" && <i className={`ti ${icon}`} />}
    </>
  );

  return (
    <div className={`${scopedClass}-wrap`} ref={wrapRef}>
      <ResponsiveStyle
        className={`${scopedClass}-wrap`}
        entries={[{ property: "text-align", value: align }]}
      />
      <ResponsiveStyle
        className={scopedClass}
        entries={[
          { property: "font-size", value: size },
          ...spacingBoxToEntries("padding", padding),
          ...spacingBoxToEntries("margin", margin),
          ...borderToEntries({
            borderWidth,
            borderStyle,
            borderColor: activeBorderColor,
            borderRadius,
          }),
        ]}
      />
      {/* Smooth fade between normal / scrolled colors. Placed BEFORE
          hoverCss so the hover transition setting wins when enabled. */}
      <style>{`.${scopedClass} { transition: color 0.2s, background-color 0.2s, border-color 0.2s; }`}</style>
      {hoverCss && <style>{hoverCss}</style>}
      {as === "button" ? (
        <button
          type="button"
          onClick={onClick}
          className={sharedClassName}
          style={{ ...sharedStyle, border: "none", cursor: "pointer" }}
        >
          {content}
        </button>
      ) : (
        <Link
          href={href || "#"}
          className={sharedClassName}
          style={sharedStyle}
        >
          {content}
        </Link>
      )}
    </div>
  );
}

const IS_AUTH_BUTTON_FIELD = {
  type: "radio",
  label: "Button Type",
  options: [
    { label: "Regular Button", value: false },
    { label: "Auth Button (Sign In / Dashboard)", value: true },
  ],
};

// Built exactly once at module load, same fix as Section.jsx —
// resolveFields must never recreate these, or every custom field's
// input loses focus after one keystroke (React remounts the DOM node
// because it sees a "different" render function every time).
const STATIC_BUTTON_FIELDS = {
  isAuthButton: IS_AUTH_BUTTON_FIELD,
  ...buttonFieldSet(),
};
const AUTH_BUTTON_FIELDS = {
  isAuthButton: IS_AUTH_BUTTON_FIELD,
  ...buttonFieldSet({ hideHref: true }),
};

const DASHBOARD_LABEL_FIELD = { type: "text", label: "Dashboard Link Text" };
const SIGN_OUT_LABEL_FIELD = { type: "text", label: "Sign Out Text" };
const AVATAR_COLOR_FIELD = colorField(
  "Logged-in Avatar Color (fallback initial)",
  [
    { label: "Brand blue", value: "#2563eb" },
    { label: "Dark", value: "#111827" },
    { label: "Red accent", value: "#f87171" },
  ],
);
const NAME_COLOR_FIELD = colorField("Logged-in Name Color", [
  {
    label: "Inherit (follows parent Section's scroll color)",
    value: "inherit",
  },
  { label: "Dark", value: "#1e293b" },
  { label: "White", value: "#ffffff" },
  { label: "Gray", value: "#9ca3af" },
]);
const SCROLLED_NAME_COLOR_FIELD = colorField(
  "Logged-in Name Color (after scroll)",
  [
    { label: "Same as normal", value: "same" },
    { label: "Dark", value: "#1e293b" },
    { label: "White", value: "#ffffff" },
    { label: "Gray", value: "#9ca3af" },
  ],
);

export const ButtonBlock = {
  label: "Button",
  fields: STATIC_BUTTON_FIELDS,
  resolveFields: (data) => {
    const isAuth = !!data.props.isAuthButton;
    if (isAuth) {
      return {
        ...AUTH_BUTTON_FIELDS,
        dashboardLabel: DASHBOARD_LABEL_FIELD,
        signOutLabel: SIGN_OUT_LABEL_FIELD,
        avatarColor: AVATAR_COLOR_FIELD,
        nameColor: NAME_COLOR_FIELD,
        scrolledNameColor: SCROLLED_NAME_COLOR_FIELD,
      };
    }
    return STATIC_BUTTON_FIELDS;
  },
  defaultProps: {
    isAuthButton: false,
    ...buttonDefaultProps(),
    dashboardLabel: "Dashboard",
    signOutLabel: "Sign Out",
    avatarColor: "#2563eb",
    nameColor: "#1e293b",
    scrolledNameColor: "same",
  },
  render: function ButtonBlockRender(props) {
    const {
      id,
      isAuthButton,
      dashboardLabel,
      signOutLabel,
      avatarColor,
      nameColor,
      scrolledNameColor,
      scrollThreshold = 10,
      align,
      margin,
    } = props;

    // Hooks called unconditionally (rules of hooks) — results just go
    // unused in the non-auth branch.
    const { themeColors } = useThemeColors();
    const { data: session } = useSession();
    const [showSignIn, setShowSignIn] = useState(false);
    const [showUserMenu, setShowUserMenu] = useState(false);
    const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
    const userWrapRef = useRef(null);
    // Only the logged-in branch below attaches userWrapRef (the other
    // two branches render ButtonRender, which tracks scroll itself).
    const scrolled = useScrolled(userWrapRef, scrollThreshold, !!session);

    if (!isAuthButton) {
      return <ButtonRender {...props} as="link" />;
    }

    const isLoggedIn = !!session;

    if (!isLoggedIn) {
      return (
        <>
          <ButtonRender
            {...props}
            as="button"
            onClick={() => setShowSignIn(true)}
          />
          {showSignIn && <SignInModal onClose={() => setShowSignIn(false)} />}
        </>
      );
    }

    // Logged in — avatar + name trigger, Dashboard/Sign Out dropdown.
    const scopedClass = `pb-button-${id}`;
    const wrapClass = `${scopedClass}-wrap`;
    const resolvedAvatar = resolveColor(avatarColor, themeColors);
    const activeNameColor =
      scrolled && !isSameColor(scrolledNameColor)
        ? scrolledNameColor
        : nameColor;
    const resolvedName = isInheritColor(activeNameColor)
      ? "var(--pb-scroll-text-color, #1e293b)"
      : resolveColor(activeNameColor, themeColors);
    const role = session?.user?.role;
    const dashboardHref =
      role === "admin" || role === "teacher" || role === "moderator"
        ? "/admin"
        : "/dashboard";

    function handleUserButtonClick(e) {
      const rect = e.currentTarget.getBoundingClientRect();
      // Dropdown is 208px wide, right-aligned to the avatar button.
      // Clamp so it never runs off either edge of a narrow phone screen.
      const left = Math.max(
        8,
        Math.min(rect.right - 208, window.innerWidth - 216),
      );
      setMenuPos({ top: rect.bottom + 8, left });
      setShowUserMenu((v) => !v);
    }

    function handleSignOut() {
      setShowUserMenu(false);
      signOut({ callbackUrl: "/" });
    }

    return (
      <>
        <ResponsiveStyle
          className={wrapClass}
          entries={alignToJustifyEntries(align)}
        />
        <ResponsiveStyle
          className={scopedClass}
          entries={spacingBoxToEntries("margin", margin)}
        />
        {/* Phones: avatar only, hide the name. */}
        <style>{`@media (max-width: 767px) { .${scopedClass}-name { display: none; } }`}</style>
        <div className={wrapClass} ref={userWrapRef}>
          <div className={scopedClass}>
            <button
              type="button"
              onClick={handleUserButtonClick}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: "transparent",
                border: "none",
                cursor: "pointer",
                padding: "6px 8px",
                borderRadius: 10,
              }}
            >
              {session.user?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={session.user.image}
                  alt={session.user.name || "User"}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "9999px",
                    objectFit: "cover",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "9999px",
                    background: resolvedAvatar,
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 800,
                    fontSize: "0.875rem",
                  }}
                >
                  {session.user?.name?.charAt(0).toUpperCase() || "U"}
                </div>
              )}
              <span
                className={`${scopedClass}-name`}
                style={{
                  color: resolvedName,
                  fontWeight: 700,
                  fontSize: "0.8125rem",
                  transition: "color 0.2s",
                }}
              >
                {session.user?.name?.split(" ")[0]}
              </span>
            </button>

            {showUserMenu && (
              <div
                onMouseLeave={() => setShowUserMenu(false)}
                style={{
                  position: "fixed",
                  top: menuPos.top,
                  left: menuPos.left,
                  width: 208,
                  background: "#ffffff",
                  border: "1px solid #f1f5f9",
                  borderRadius: 12,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                  padding: 6,
                  zIndex: 9999,
                }}
              >
                <div
                  style={{
                    padding: "8px 10px",
                    borderBottom: "1px solid #f1f5f9",
                    marginBottom: 4,
                  }}
                >
                  <p
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      color: "#1e293b",
                      margin: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {session.user?.name}
                  </p>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: "#94a3b8",
                      margin: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {session.user?.email}
                  </p>
                </div>
                <Link
                  href={dashboardHref}
                  onClick={() => setShowUserMenu(false)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "8px 10px",
                    borderRadius: 8,
                    fontSize: "0.875rem",
                    color: "#475569",
                    textDecoration: "none",
                  }}
                >
                  <i className="ti ti-layout-dashboard" />
                  {dashboardLabel}
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "8px 10px",
                    borderRadius: 8,
                    fontSize: "0.875rem",
                    color: "#f43f5e",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <i className="ti ti-logout" />
                  {signOutLabel}
                </button>
              </div>
            )}
          </div>
        </div>
      </>
    );
  },
};
