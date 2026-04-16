"use client";

import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useI18n } from "@/components/shared/I18nProvider";
import { useCart } from "@/features/cart/CartContext";

export default function CartMiniBar() {
  const { t } = useI18n();
  const { cart } = useCart();
  const hydrated = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  const totalOrders = hydrated ? cart.totalOrders : 0;
  const totalPrice = hydrated ? cart.totalPrice : 0;

  if (totalOrders === 0) return null;

  return (
    <Box
      sx={{
        backgroundColor: "var(--brand-red)",
        color: "#fff",
        py: 0.85,
        position: "sticky",
        top: "var(--site-nav-height, 64px)",
        zIndex: 18,
        borderBottom: "1px solid rgba(255,255,255,0.18)",
      }}
    >
      <Stack
        direction={{ xs: "row", sm: "row" }}
        spacing={1.2}
        justifyContent="space-between"
        alignItems="center"
        sx={{ px: { xs: 1.5, sm: 2 } }}
      >
        <Stack direction="row" spacing={0.8} alignItems="center">
          <ShoppingBagIcon fontSize="small" />
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {t("cart.minibar", {
              count: totalOrders,
              suffix: totalOrders === 1 ? "" : "s",
              total: totalPrice.toFixed(2),
            })}
          </Typography>
        </Stack>
        <Button
          component={Link}
          href="/cart"
          size="small"
          variant="outlined"
          sx={{ color: "#fff", borderColor: "rgba(255,255,255,0.6)", py: 0.1, px: 1.4 }}
        >
          {t("cart.view")}
        </Button>
      </Stack>
    </Box>
  );
}
