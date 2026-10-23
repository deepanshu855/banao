import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import GradientASCII from "../bg/GradientASCII";
import { ArrowRight } from "lucide-react";

const LandingPage = () => {
  const { isAuthenticated } = useAuth();
  const dest = isAuthenticated ? "/projects" : "/login";

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        minHeight: "100vh",
        background: "#08080d",
        color: "#fff",
        overflow: "hidden",
        isolation: "isolate",
      }}
    >
      {/* ── Animated background ───────────────────── */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 0,
          pointerEvents: "auto",
        }}
      >
        <GradientASCII
          colors={["#08080d", "#0a0a18", "#0e2fa0", "#0ea5e9", "#22d3ee"]}
          shape="horizon"
          characters=" .:-=+*#%@"
          cellSize={16}
          density={0.78}
          glyphOpacity={0.95}
          glow={0.3}
          depthOfField={0}
          flicker={0.12}
          softness={0.55}
          scale={1.05}
          flow={0.45}
          speed={0.8}
          gradientOpacity={1}
          grain={0.05}
          variation={0}
          mouseInteraction
          scrambleRadius={0.12}
          clickEffect="wave"
          intro
          lightMode={false}
        />
      </div>

      {/* ── Floating navbar ───────────────────────── */}
      <nav
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "22px 32px",
          pointerEvents: "auto",
        }}
      >
        {/* Brand */}
        <Link
          to="/"
          style={{
            fontFamily: "'Noto Sans Devanagari', sans-serif",
            fontWeight: 700,
            fontSize: "1.25rem",
            letterSpacing: "-0.02em",
            color: "#fff",
            textDecoration: "none",
            lineHeight: 1,
          }}
        >
          बनाओ
        </Link>

        {/* Get started */}
        <Link
          to={dest}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "9px 18px",
            borderRadius: 8,
            background: "#f5f5f7",
            color: "#08080d",
            fontSize: "0.8125rem",
            fontWeight: 600,
            textDecoration: "none",
            letterSpacing: "-0.01em",
            transition: "background 0.15s ease, transform 0.1s ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "#ffffff";
            e.currentTarget.style.transform = "translateY(-1px)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "#f5f5f7";
            e.currentTarget.style.transform = "translateY(0)";
          }}
        >
          Get started
        </Link>
      </nav>

      {/* ── Hero content — bottom-left ─────────────── */}
      <main
        style={{
          position: "relative",
          zIndex: 1,
          minHeight: "100vh",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          alignItems: "flex-start",
          padding: "32px",
          paddingBottom: "40px",
          pointerEvents: "none",
        }}
      >
        <h1
          style={{
            margin: "0 0 14px",
            fontSize: "clamp(1.75rem, 3.8vw, 3.25rem)",
            fontWeight: 700,
            letterSpacing: "-0.045em",
            lineHeight: 1.1,
            color: "#fff",
            whiteSpace: "nowrap",
            maxWidth: "100%",
          }}
        >
          Turn ideas into production code.
        </h1>

        <p
          style={{
            maxWidth: 480,
            margin: "0 0 28px",
            fontSize: "clamp(0.9375rem, 1.5vw, 1.0625rem)",
            lineHeight: 1.6,
            color: "#b8b8c4",
          }}
        >
          Build full-stack applications with AI,&nbsp;from a simple prompt.
        </p>

        {/* CTA buttons */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 10,
            pointerEvents: "auto",
          }}
        >
          {/* Primary CTA */}
          <Link
            to={dest}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              padding: "12px 20px",
              borderRadius: 9,
              background: "#f5f5f7",
              color: "#08080d",
              fontSize: "0.9375rem",
              fontWeight: 600,
              textDecoration: "none",
              letterSpacing: "-0.01em",
              transition: "background 0.15s ease, transform 0.1s ease, box-shadow 0.15s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#ffffff";
              e.currentTarget.style.transform = "translateY(-1px)";
              e.currentTarget.style.boxShadow = "0 8px 24px rgba(255,255,255,0.15)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#f5f5f7";
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "none";
            }}
          >
            Start building
            <ArrowRight size={15} />
          </Link>
        </div>
      </main>
    </div>
  );
};

export default LandingPage;

