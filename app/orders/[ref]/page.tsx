"use client";

import DeliveryDiningIcon from "@mui/icons-material/DeliveryDining";
import StorefrontIcon from "@mui/icons-material/Storefront";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import CartMiniBar from "@/components/customer/CartMiniBar";
import ConfirmActionDialog from "@/components/shared/ConfirmActionDialog";
import SiteNavbar from "@/components/shared/SiteNavbar";
import { useCart } from "@/features/cart/CartContext";
import { formatOrderTimestamp } from "@/features/checkout/order-format";
import { formatOrderEtaMinutes } from "@/features/checkout/order-status";
import type { OrderStatus } from "@/features/checkout/checkout.types";
import { useI18n } from "@/components/shared/I18nProvider";
import { useOrdersApi } from "@/hooks/useOrdersApi";

const STATUS_CONFIG: Record<OrderStatus, { color: "default" | "warning" | "info" | "success" | "error" }> = {
  pending: { color: "default" },
  in_progress: { color: "warning" },
  ready: { color: "info" },
  completed: { color: "success" },
  cancelled: { color: "error" },
};

const STATUS_ORDER: OrderStatus[] = ["pending", "in_progress", "ready", "completed"];

export default function OrderDetailPage() {
  const params = useParams<{ ref: string }>();
  const router = useRouter();
  const { cart, remakeOrder } = useCart();
  const { t } = useI18n();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [confirmDescription, setConfirmDescription] = useState("");
  const [confirmLabel, setConfirmLabel] = useState("");
  const [confirmColor, setConfirmColor] = useState<"primary" | "warning" | "error">("primary");
  const [confirmAction, setConfirmAction] = useState<() => void>(() => () => {});

  const ref = String(params.ref ?? "");
  const { order, loading, updateOrderStatus } = useOrdersApi({ ref, enabled: Boolean(ref) });

  // Move useMemo hooks before any conditional returns to follow React Hooks rules
  const tax = useMemo(() => (order ? order.taxAmount : 0), [order]);
  const total = useMemo(() => (order ? order.totalPrice : 0), [order]);

  if (loading) {
    return (
      <>
        <SiteNavbar />
        <CartMiniBar />
        <Container maxWidth="md" sx={{ py: 6 }}>
          <Typography color="text.secondary">{t("orders.loading")}</Typography>
        </Container>
      </>
    );
  }

  if (!order) {
    return (
      <>
        <SiteNavbar />
        <CartMiniBar />
        <Container maxWidth="md" sx={{ py: 6 }}>
          <Stack spacing={2}>
            <Typography variant="h4" sx={{ fontWeight: 800 }}>{t("order_detail.not_found")}</Typography>
            <Typography sx={{ color: "var(--foreground-muted)" }}>
              {t("order_detail.not_found_copy")}
            </Typography>
            <Button component={Link} href="/orders" variant="contained" sx={{ width: "fit-content" }}>
              {t("order_detail.back_orders")}
            </Button>
          </Stack>
        </Container>
      </>
    );
  }

  const status = STATUS_CONFIG[order.status];
  const isDelivery = order.form.fulfillment === "delivery";
  const progressIndex = STATUS_ORDER.indexOf(order.status);
  const pickupMessageKey: Record<OrderStatus, string> = {
    pending: "order_detail.pickup_pending",
    in_progress: "order_detail.pickup_in_progress",
    ready: "order_detail.pickup_ready",
    completed: "order_detail.pickup_completed",
    cancelled: "order_detail.pickup_cancelled",
  };

  const handleRemake = () => {
    if (cart.totalOrders > 0) {
      setConfirmTitle(t("order_detail.replace_title"));
      setConfirmDescription(t("order_detail.replace_desc"));
      setConfirmLabel(t("orders.replace_cart"));
      setConfirmColor("warning");
      setConfirmAction(() => () => {
        remakeOrder(order.orders);
        setConfirmOpen(false);
        router.push("/checkout");
      });
      setConfirmOpen(true);
      return;
    }

    remakeOrder(order.orders);
    router.push("/checkout");
  };

  const handleCancel = () => {
    setConfirmTitle(t("orders.cancel_title"));
    setConfirmDescription(t("orders.cancel_desc"));
    setConfirmLabel(t("orders.cancel"));
    setConfirmColor("error");
    setConfirmAction(() => () => {
      void updateOrderStatus(order.ref, "cancelled", { cancelledBy: "customer" });
      setConfirmOpen(false);
    });
    setConfirmOpen(true);
  };

  return (
    <>
      <SiteNavbar />
      <CartMiniBar />
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Stack spacing={3}>
          <Card variant="outlined" sx={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <CardContent>
              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" spacing={1.5}>
                <Box>
                  <Typography variant="h4" sx={{ fontWeight: 900, fontFamily: "Georgia, serif" }}>
                    {order.ref}
                  </Typography>
                  <Typography sx={{ color: "var(--foreground-muted)", mt: 0.5 }}>
                    {t("order_detail.placed", { date: formatOrderTimestamp(order.placedAt) })}
                  </Typography>
                </Box>
                <Chip label={t(`status.${order.status}`)} color={status.color} sx={{ alignSelf: { xs: "flex-start", sm: "center" } }} />
              </Stack>
            </CardContent>
          </Card>

          {order.status !== "cancelled" && (
            <Card variant="outlined" sx={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <CardContent>
                <Stack spacing={1.2}>
                  <Typography variant="subtitle2" sx={{ color: "var(--foreground-muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                    {t("order_detail.progress")}
                  </Typography>
                  <Stack direction="row" spacing={{ xs: 0.8, sm: 1.2 }} alignItems="center" sx={{ overflowX: "auto", pb: 0.25 }}>
                    {STATUS_ORDER.map((step, index) => {
                      const isActive = step === order.status;
                      const isComplete = progressIndex >= index && progressIndex !== -1;

                      return (
                        <Stack key={step} direction="row" spacing={1.2} alignItems="center" sx={{ minWidth: "fit-content" }}>
                          <Stack spacing={0.55} alignItems="center" sx={{ minWidth: { xs: 72, sm: 84 } }}>
                            <Box
                              sx={{
                                width: 12,
                                height: 12,
                                borderRadius: "50%",
                                background: isComplete ? "var(--brand-red)" : "rgba(0,0,0,0.15)",
                                boxShadow: isActive ? "0 0 0 6px rgba(181,49,47,0.12)" : "none",
                              }}
                            />
                            <Typography variant="caption" sx={{ color: isActive ? "var(--foreground)" : "var(--foreground-muted)", fontWeight: isActive ? 700 : 500, textAlign: "center", lineHeight: 1.15 }}>
                              {t(`status.${step}`)}
                            </Typography>
                          </Stack>
                          {index < STATUS_ORDER.length - 1 && (
                            <Box
                              sx={{
                                width: { xs: 22, sm: 44 },
                                height: 2,
                                borderRadius: 999,
                                background: progressIndex > index ? "var(--brand-red)" : "rgba(0,0,0,0.15)",
                              }}
                            />
                          )}
                        </Stack>
                      );
                    })}
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          )}

          <Card variant="outlined" sx={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <CardContent>
              <Stack spacing={0.45}>
                <Typography variant="body2" sx={{ color: "var(--foreground)" }}>
                  {t(`status.${order.status}_desc`)}
                </Typography>
                {order.status === "in_progress" && order.etaMinutes && (
                  <Typography variant="body2" color="warning.main" sx={{ fontWeight: 700 }}>
                    {t("orders.estimated", { eta: formatOrderEtaMinutes(order.etaMinutes) })}
                  </Typography>
                )}
                {order.status === "cancelled" && order.cancellationNote?.trim() && (
                  <Typography variant="body2" color="error.main" sx={{ fontWeight: 700 }}>
                    {t("order_detail.restaurant_note", { note: order.cancellationNote })}
                  </Typography>
                )}
              </Stack>
            </CardContent>
          </Card>

          <Stack direction={{ xs: "column", md: "row" }} spacing={3} alignItems="flex-start">
            <Card variant="outlined" sx={{ flex: 1, width: "100%", background: "var(--surface)", borderColor: "var(--border)" }}>
              <CardContent>
                <Typography variant="h6" sx={{ color: "var(--brand-red)", fontWeight: 800, mb: 2 }}>
                  {t("order_detail.items")}
                </Typography>

                <Stack spacing={1.5}>
                  {order.orders.map((entry, index) => (
                    <Box key={entry.orderId}>
                      <Chip label={`Order ${index + 1}`} size="small" sx={{ mb: 1, backgroundColor: "var(--brand-red)", color: "#fff" }} />
                      <Stack spacing={0.7}>
                        {entry.lines.map((line) => (
                          <Box key={`${entry.orderId}-${line.id}`} sx={{ display: "flex", justifyContent: "space-between", gap: 1.5 }}>
                            <Typography>{line.cartQuantity}x {line.name}</Typography>
                            <Typography>${(line.price * line.cartQuantity).toFixed(2)}</Typography>
                          </Box>
                        ))}
                      </Stack>
                      <Box sx={{ display: "flex", justifyContent: "space-between", pt: 0.6 }}>
                        <Typography variant="body2" sx={{ color: "var(--foreground-muted)" }}>{t("checkout.order_total")}</Typography>
                        <Typography variant="body2" sx={{ color: "var(--foreground-muted)" }}>${entry.total.toFixed(2)}</Typography>
                      </Box>
                      {index < order.orders.length - 1 && <Divider sx={{ my: 1.5 }} />}
                    </Box>
                  ))}
                </Stack>

                <Divider sx={{ my: 2 }} />
                <Stack spacing={0.7}>
                  <Box sx={{ display: "flex", justifyContent: "space-between" }}><Typography>{t("cart.subtotal")}</Typography><Typography>${(total - tax).toFixed(2)}</Typography></Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between" }}><Typography>{t("cart.tax")}</Typography><Typography>${tax.toFixed(2)}</Typography></Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between" }}><Typography sx={{ fontWeight: 800 }}>{t("cart.total")}</Typography><Typography sx={{ fontWeight: 800, color: "var(--brand-red)" }}>${total.toFixed(2)}</Typography></Box>
                </Stack>
              </CardContent>
            </Card>

            <Stack spacing={2} sx={{ width: { xs: "100%", md: 300 } }}>
              <Card variant="outlined" sx={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                <CardContent>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.9 }}>
                    {isDelivery ? <DeliveryDiningIcon color="primary" fontSize="small" /> : <StorefrontIcon color="primary" fontSize="small" />}
                    <Typography variant="subtitle2" sx={{ color: "var(--foreground-muted)" }}>
                      {isDelivery ? t("checkout.delivery") : t("checkout.pickup")}
                    </Typography>
                  </Stack>
                  {isDelivery ? (
                    <Stack>
                      <Typography variant="body2" sx={{ color: "var(--foreground)" }}>{order.form.deliveryAddress?.street}</Typography>
                      <Typography variant="body2" sx={{ color: "var(--foreground-muted)" }}>
                        {[order.form.deliveryAddress?.city, order.form.deliveryAddress?.state].filter(Boolean).join(", ")}
                        {order.form.deliveryAddress?.zipCode ? ` ${order.form.deliveryAddress.zipCode}` : ""}
                      </Typography>
                    </Stack>
                  ) : (
                    <Typography variant="body2" sx={{ color: "var(--foreground)" }}>{t(pickupMessageKey[order.status])}</Typography>
                  )}
                </CardContent>
              </Card>

              <Card variant="outlined" sx={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                <CardContent>
                  <Typography variant="subtitle2" sx={{ color: "var(--foreground-muted)", mb: 0.7 }}>{t("order_detail.contact")}</Typography>
                  <Typography>{order.form.name || t("guest.guest")}</Typography>
                  <Typography sx={{ color: "var(--foreground-muted)" }}>{order.form.email || t("welcome.email")}</Typography>
                  <Typography sx={{ color: "var(--foreground-muted)" }}>{order.form.phone}</Typography>
                </CardContent>
              </Card>

              <Card variant="outlined" sx={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                <CardContent>
                  <Typography variant="subtitle2" sx={{ color: "var(--foreground-muted)", mb: 0.7 }}>{t("order_detail.payment")}</Typography>
                  <Typography>{order.form.payment === "cash" ? t("checkout.cash") : t("checkout.card")}</Typography>
                </CardContent>
              </Card>

              {order.form.specialInstructions?.trim() && (
                <Card variant="outlined" sx={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                  <CardContent>
                    <Typography variant="subtitle2" sx={{ color: "var(--foreground-muted)", mb: 0.7 }}>{t("order_detail.instructions")}</Typography>
                    <Typography variant="body2" sx={{ color: "var(--foreground)" }}>{order.form.specialInstructions}</Typography>
                  </CardContent>
                </Card>
              )}
            </Stack>
          </Stack>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
            <Button variant="contained" onClick={handleRemake}>{t("order_detail.remake")}</Button>
            <Button component={Link} href="/menu" variant="outlined">{t("order_detail.browse")}</Button>
            <Button component={Link} href="/orders" variant="outlined">{t("order_detail.all")}</Button>
            {order.status === "pending" && (
              <Button color="error" variant="outlined" onClick={handleCancel}>
                {t("orders.cancel")}
              </Button>
            )}
          </Stack>

          <ConfirmActionDialog
            open={confirmOpen}
            title={confirmTitle}
            description={confirmDescription}
            confirmLabel={confirmLabel}
            confirmColor={confirmColor}
            onClose={() => setConfirmOpen(false)}
            onConfirm={confirmAction}
          />
        </Stack>
      </Container>
    </>
  );
}
