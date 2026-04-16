"use client";

import Stack from "@mui/material/Stack";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import type { MenuCategory } from "@/features/menu/menu.data";
import { useI18n } from "@/components/shared/I18nProvider";

const categoryEmojis: Record<string, string> = {
  All: "🍴",
  Breakfast: "🍳",
  Appetizers: "🌶️",
  Classics: "🍲",
  Tacos: "🌮",
  Tostadas: "🥙",
  Burritos: "🌯",
  Plates: "🍛",
  "Traditional Oaxacan": "🧺",
  Seafood: "🦐",
  "Kids Menu": "🧒",
  "À La Carte": "🍽️",
  Extras: "➕",
  Desserts: "🍮",
  Drinks: "🥤",
};

type CategorySidebarProps = {
  categories: (string | MenuCategory)[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
};

export default function CategorySidebar({
  categories,
  selectedCategory,
  onSelectCategory,
}: CategorySidebarProps) {
  const { categoryLabel } = useI18n();

  return (
    <Stack
      spacing={{ xs: 1.1, md: 0.15 }}
      sx={{
        flexDirection: { xs: "row", md: "column" },
        overflowX: { xs: "auto", md: "visible" },
        pb: { xs: 0.75, md: 0 },
        pr: { xs: 0.5, md: 0 },
        px: { xs: 0.25, md: 1.25 },
        py: { xs: 0, md: 1.25 },
        borderRadius: 0,
        background: {
          xs: "transparent",
          md: "linear-gradient(180deg, rgba(255,252,247,0.85) 0%, rgba(246,237,223,0.8) 100%)",
        },
        border: { xs: "none", md: "1px solid rgba(185,134,42,0.25)" },
        boxShadow: { xs: "none", md: "var(--shadow-soft)" },
        /* hide scrollbar on mobile while keeping scroll functionality */
        "&::-webkit-scrollbar": { display: "none" },
        scrollbarWidth: "none",
      }}
    >
      {categories.map((category) => (
        <ButtonBase
          key={category}
          onClick={() => onSelectCategory(category)}
          sx={{
            display: "inline-flex",
            flexShrink: 0,
            width: { xs: "max-content", md: "100%" },
            cursor: "pointer",
            transition: "all 0.2s ease",
            justifyContent: "flex-start",
            border: "none",
            borderRadius: 0,
            background:
              selectedCategory === category
                ? "rgba(181,49,47,0.12)"
                : "transparent",
            boxShadow: "none",
            "&:hover": {
              transform: { xs: "none", md: "translateY(-2px)" },
              boxShadow: "none",
              background: "rgba(181,49,47,0.08)",
            },
          }}
        >
          <Box
            sx={{
              display: "flex",
              gap: 1.5,
              alignItems: "center",
              width: "100%",
              p: { xs: 1, md: 1.2 },
              borderLeft: "none",
            }}
          >
            <Box
              sx={{
                width: { xs: 26, md: 28 },
                textAlign: "center",
                fontSize: { xs: "1.15rem", md: "1.25rem" },
              }}
            >
              {categoryEmojis[category as keyof typeof categoryEmojis] ?? "🍽️"}
            </Box>
            <Typography
              variant="body2"
              sx={{
                fontWeight: selectedCategory === category ? 700 : 600,
                color: selectedCategory === category ? "primary.main" : "text.primary",
                whiteSpace: "nowrap",
                fontSize: { xs: "0.92rem", md: "0.98rem" },
                letterSpacing: "0.01em",
              }}
            >
              {categoryLabel(String(category))}
            </Typography>
          </Box>
        </ButtonBase>
      ))}
    </Stack>
  );
}
