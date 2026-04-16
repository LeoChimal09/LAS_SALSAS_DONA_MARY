"use client";

import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  FormControl,
  FormControlLabel,
  FormLabel,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import StorefrontIcon from "@mui/icons-material/Storefront";
import Link from "next/link";
import CartMiniBar from "@/components/customer/CartMiniBar";
import SiteNavbar from "@/components/shared/SiteNavbar";
import { useI18n } from "@/components/shared/I18nProvider";
import { useCart } from "@/features/cart/CartContext";
import { useOrderHistory } from "@/features/checkout/OrderHistoryContext";
import type { PlacedOrder, PaymentMethod } from "@/features/checkout/checkout.types";
import { useCustomerProfile } from "@/features/customer/CustomerProfileContext";

export default function CheckoutPage() {
  const { t } = useI18n();
  const { cart, clearCart } = useCart();
  const { addOrder } = useOrderHistory();
  const { profile, updateProfile } = useCustomerProfile();

  const [formData, setFormData] = useState({
    customerName: profile?.name ?? "",
    customerEmail: profile?.email ?? "",
    customerPhone: profile?.phone ?? "",
    fulfillmentType: "pickup" as "pickup" | "delivery",
    paymentMethod: (profile?.preferredPayment ?? "cash") as PaymentMethod,
    deliveryAddress: profile?.deliveryAddress
      ? `${profile.deliveryAddress.street}, ${profile.deliveryAddress.city}, ${profile.deliveryAddress.state} ${profile.deliveryAddress.zipCode}`
      : "",
    specialInstructions: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [placedRef, setPlacedRef] = useState<string | null>(null);

  const pageBackgroundSx = {
    position: "relative",
    overflow: "hidden",
    minHeight: "calc(100vh - var(--site-nav-height, 64px))",
    background: "linear-gradient(180deg, #f7efe0 0%, #f4ebdc 42%, #f2e7d7 100%)",
    "&::before": {
      content: '""',
      position: "absolute",
      inset: 0,
      background:
        "radial-gradient(58rem 30rem at -8% -10%, rgba(202,109,46,0.18), transparent 65%), radial-gradient(52rem 28rem at 112% 4%, rgba(47,122,82,0.16), transparent 68%), radial-gradient(46rem 24rem at 50% 115%, rgba(185,134,42,0.12), transparent 70%)",
      pointerEvents: "none",
      zIndex: 0,
    },
  } as const;

  if (cart.orders.length === 0 && !placedRef) {
    return (
      <>
        <SiteNavbar />
        <CartMiniBar />
        <Box sx={pageBackgroundSx}>
          <Container maxWidth="md" sx={{ py: 8, position: "relative", zIndex: 1 }}>
            <Stack spacing={3} alignItems="center" textAlign="center">
              <Typography variant="h4" sx={{ color: "var(--foreground)" }}>
                {t("checkout.empty")}
              </Typography>
              <Button component={Link} href="/menu" variant="contained" sx={{ background: "linear-gradient(135deg, var(--brand-pink), #f5316d)", color: "#fff" }}>
                {t("checkout.back_menu")}
              </Button>
            </Stack>
          </Container>
        </Box>
      </>
    );
  }

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!formData.customerName.trim()) newErrors.customerName = t("validation.name_required");
    if (!formData.customerEmail.trim()) newErrors.customerEmail = t("validation.email_required");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.customerEmail)) newErrors.customerEmail = t("validation.email_invalid");
    if (!formData.customerPhone.trim()) newErrors.customerPhone = t("validation.phone_required");
    if (formData.fulfillmentType === "delivery" && !formData.deliveryAddress.trim()) {
      newErrors.deliveryAddress = t("validation.address_required");
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);

    try {
      const generatedRef = `LSD-${Date.now().toString().slice(-6)}`;
      const subtotal = cart.totalPrice;
      const taxAmount = subtotal * 0.08;
      const totalWithTax = subtotal + taxAmount;

      const order: PlacedOrder = {
        ref: generatedRef,
        placedAt: new Date().toISOString(),
        status: "pending",
        form: {
          name: formData.customerName,
          phone: formData.customerPhone,
          email: formData.customerEmail,
          fulfillment: formData.fulfillmentType,
          payment: formData.paymentMethod,
          specialInstructions: formData.specialInstructions || undefined,
          deliveryAddress:
            formData.fulfillmentType === "delivery"
              ? {
                  street: formData.deliveryAddress,
                  city: "",
                  state: "IL",
                  zipCode: "",
                }
              : undefined,
        },
        orders: cart.orders,
        totalPrice: totalWithTax,
        taxAmount,
      };

      addOrder(order);

      updateProfile({
        name: formData.customerName,
        phone: formData.customerPhone,
        email: formData.customerEmail,
        preferredPayment: formData.paymentMethod,
        deliveryAddress:
          formData.fulfillmentType === "delivery"
            ? {
                street: formData.deliveryAddress,
                city: "",
                state: "IL",
                zipCode: "",
              }
            : undefined,
      });

      clearCart();
      setPlacedRef(order.ref);
    } catch {
      setErrors({ submit: t("checkout.submit_error") });
    } finally {
      setIsSubmitting(false);
    }
  };

  const subtotal = cart.totalPrice;
  const tax = subtotal * 0.08;
  const total = subtotal + tax;
  const totalItems = cart.orders.reduce(
    (acc, order) => acc + order.lines.reduce((lineAcc, line) => lineAcc + line.cartQuantity, 0),
    0,
  );

  if (placedRef) {
    return (
      <>
        <SiteNavbar />
        <Box sx={pageBackgroundSx}>
          <Container maxWidth="sm" sx={{ py: 7, position: "relative", zIndex: 1 }}>
            <Paper sx={{ p: 3.5 }}>
              <Stack spacing={1.5}>
                <Typography variant="h4" sx={{ fontFamily: "var(--font-display)", color: "var(--foreground)" }}>
                  {t("order_confirmation.order_placed")}
                </Typography>
                <Typography color="text.secondary">
                  {t("order_confirmation.thank_you", { name: formData.customerName || t("guest.guest"), ref: placedRef })}
                </Typography>
                <Stack direction="row" spacing={1}>
                  <Button component={Link} href="/orders" variant="contained">
                    {t("order_confirmation.view_orders")}
                  </Button>
                  <Button component={Link} href="/menu" variant="outlined">
                    {t("order_detail.browse")}
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          </Container>
        </Box>
      </>
    );
  }

  return (
    <>
      <SiteNavbar />
      <CartMiniBar />
      <Box sx={pageBackgroundSx}>
      <Container maxWidth="lg" sx={{ py: 4, position: "relative", zIndex: 1 }}>
        <Typography variant="h3" sx={{ mb: 4, color: "var(--foreground)", fontFamily: "var(--font-display)" }}>
          {t("checkout.title")}
        </Typography>

        {errors.submit && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {errors.submit}
          </Alert>
        )}

        <Stack direction={{ xs: "column", md: "row" }} spacing={4}>
          <Box sx={{ flex: 1 }}>
            <form onSubmit={handleSubmit}>
              <Stack spacing={3}>
                <Box>
                  <Typography variant="h6" sx={{ mb: 2, color: "var(--brand-pink)", fontFamily: "var(--font-display)" }}>
                    {t("checkout.info")}
                  </Typography>
                  <Stack spacing={2}>
                    <TextField label={t("checkout.full_name")} value={formData.customerName} onChange={(e) => setFormData({ ...formData, customerName: e.target.value })} error={!!errors.customerName} helperText={errors.customerName} fullWidth />
                    <TextField label={t("checkout.email")} type="email" value={formData.customerEmail} onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })} error={!!errors.customerEmail} helperText={errors.customerEmail} fullWidth />
                    <TextField label={t("checkout.phone")} value={formData.customerPhone} onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })} error={!!errors.customerPhone} helperText={errors.customerPhone} fullWidth />
                  </Stack>
                </Box>

                <Box>
                  <Typography variant="h6" sx={{ mb: 2, color: "var(--brand-pink)", fontFamily: "var(--font-display)" }}>
                    {t("checkout.fulfillment")}
                  </Typography>
                  <FormControl component="fieldset" fullWidth sx={{ mb: 2 }}>
                    <FormLabel sx={{ color: "var(--foreground-secondary)", mb: 1 }}>{t("checkout.choose_fulfillment")}</FormLabel>
                    <RadioGroup
                      value={formData.fulfillmentType}
                      onChange={(e) => setFormData({ ...formData, fulfillmentType: e.target.value as "pickup" | "delivery" })}
                      sx={{ gap: 1.25, flexDirection: { xs: "column", sm: "row" } }}
                    >
                      <FormControlLabel
                        value="pickup"
                        control={<Radio sx={{ color: "var(--brand-pink)" }} />}
                        label={<Stack direction="row" spacing={0.75} alignItems="center"><StorefrontIcon fontSize="small" /><span>{t("checkout.pickup")}</span></Stack>}
                      />
                      <FormControlLabel
                        value="delivery"
                        control={<Radio sx={{ color: "var(--brand-pink)" }} />}
                        label={<Stack direction="row" spacing={0.75} alignItems="center"><LocalShippingIcon fontSize="small" /><span>{t("checkout.delivery")}</span></Stack>}
                      />
                    </RadioGroup>
                  </FormControl>

                  {formData.fulfillmentType === "pickup" ? (
                    <Paper sx={{ backgroundColor: "rgba(232, 25, 125, 0.1)", p: 2, borderRadius: 1 }}>
                      <Typography variant="body2" sx={{ color: "var(--foreground)" }}>637 1st St, Silvis, IL</Typography>
                    </Paper>
                  ) : (
                    <TextField label={t("checkout.delivery_address")} value={formData.deliveryAddress} onChange={(e) => setFormData({ ...formData, deliveryAddress: e.target.value })} error={!!errors.deliveryAddress} helperText={errors.deliveryAddress} fullWidth multiline rows={3} />
                  )}
                </Box>

                <Box>
                  <Typography variant="h6" sx={{ mb: 2, color: "var(--brand-pink)", fontFamily: "var(--font-display)" }}>
                    {t("checkout.instructions")}
                  </Typography>
                  <TextField label={t("checkout.instructions_placeholder")} value={formData.specialInstructions} onChange={(e) => setFormData({ ...formData, specialInstructions: e.target.value })} fullWidth multiline rows={3} />
                </Box>

                <Box>
                  <Typography variant="h6" sx={{ mb: 2, color: "var(--brand-pink)", fontFamily: "var(--font-display)" }}>
                    {t("checkout.payment")}
                  </Typography>
                  <FormControl component="fieldset" fullWidth>
                    <FormLabel sx={{ color: "var(--foreground-secondary)", mb: 1 }}>{t("checkout.payment_method")}</FormLabel>
                    <RadioGroup
                      value={formData.paymentMethod}
                      onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value as PaymentMethod })}
                      sx={{ gap: 1.25, flexDirection: { xs: "column", sm: "row" } }}
                    >
                      <FormControlLabel value="cash" control={<Radio sx={{ color: "var(--brand-pink)" }} />} label={t("checkout.cash")} />
                      <FormControlLabel value="card" control={<Radio sx={{ color: "var(--brand-pink)" }} />} label={t("checkout.card")} />
                    </RadioGroup>
                  </FormControl>
                </Box>

                <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                  <Button component={Link} href="/cart" variant="outlined" sx={{ color: "var(--brand-pink)", borderColor: "var(--brand-pink)", width: { xs: "100%", sm: "auto" } }}>{t("checkout.back_cart")}</Button>
                  <Button type="submit" disabled={isSubmitting} variant="contained" sx={{ background: "linear-gradient(135deg, var(--brand-pink), #f5316d)", color: "#fff", flex: 1, width: { xs: "100%", sm: "auto" } }}>
                    {isSubmitting ? t("checkout.placing") : t("checkout.place_order")}
                  </Button>
                </Stack>
              </Stack>
            </form>
          </Box>

          <Box sx={{ flex: 1, order: { xs: -1, md: 0 } }}>
            <Paper sx={{ backgroundColor: "var(--card-background)", p: 3 }}>
              <Typography variant="h6" sx={{ mb: 1.5, color: "var(--brand-pink)", fontFamily: "var(--font-display)" }}>
                {t("checkout.summary")}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                <Chip size="small" label={`${cart.totalOrders} order${cart.totalOrders === 1 ? "" : "s"}`} sx={{ backgroundColor: "rgba(232, 25, 125, 0.18)", color: "var(--brand-pink)" }} />
                <Chip size="small" label={t("cart.item_count", { count: totalItems, suffix: totalItems === 1 ? "" : "s" })} sx={{ backgroundColor: "rgba(255,255,255,0.08)", color: "var(--foreground-secondary)" }} />
              </Stack>

              <Stack spacing={1.25} sx={{ mb: 3, maxHeight: 280, overflowY: "auto", pr: 0.5 }}>
                {cart.orders.map((order, index) => (
                  <Box key={order.orderId}>
                    <Typography sx={{ color: "var(--brand-pink)", fontWeight: 700, fontSize: "0.86rem", letterSpacing: "0.02em", mb: 0.75 }}>
                      ORDER {index + 1}
                    </Typography>
                    <Stack spacing={0.65}>
                      {order.lines.map((line) => (
                        <Box key={`${order.orderId}-${line.id}`} sx={{ display: "flex", justifyContent: "space-between", gap: 1.5 }}>
                          <Typography sx={{ color: "var(--foreground)", fontSize: "0.94rem" }}>
                            {line.cartQuantity}x {line.name}
                          </Typography>
                          <Typography sx={{ color: "var(--foreground)", fontSize: "0.92rem", whiteSpace: "nowrap" }}>
                            ${(line.price * line.cartQuantity).toFixed(2)}
                          </Typography>
                        </Box>
                      ))}
                      <Box sx={{ display: "flex", justifyContent: "space-between", pt: 0.4 }}>
                        <Typography sx={{ color: "var(--foreground-secondary)", fontSize: "0.82rem" }}>{t("checkout.order_total")}</Typography>
                        <Typography sx={{ color: "var(--foreground-secondary)", fontSize: "0.82rem" }}>${order.total.toFixed(2)}</Typography>
                      </Box>
                    </Stack>
                    {index < cart.orders.length - 1 && <Divider sx={{ backgroundColor: "rgba(255,255,255,0.08)", my: 1.15 }} />}
                  </Box>
                ))}
              </Stack>

              <Divider sx={{ backgroundColor: "rgba(232, 25, 125, 0.2)", my: 2 }} />
              <Stack spacing={1.5} sx={{ mb: 3 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between" }}><Typography sx={{ color: "var(--foreground-secondary)" }}>{t("cart.subtotal")}</Typography><Typography sx={{ color: "var(--foreground)" }}>${subtotal.toFixed(2)}</Typography></Box>
                <Box sx={{ display: "flex", justifyContent: "space-between" }}><Typography sx={{ color: "var(--foreground-secondary)" }}>{t("cart.tax")}</Typography><Typography sx={{ color: "var(--foreground)" }}>${tax.toFixed(2)}</Typography></Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", paddingTop: 1.5, borderTop: "2px solid var(--brand-pink)" }}><Typography sx={{ color: "var(--brand-pink)", fontWeight: 600 }}>{t("cart.total")}</Typography><Typography sx={{ color: "var(--brand-pink)", fontWeight: 600, fontSize: "1.2rem" }}>${total.toFixed(2)}</Typography></Box>
              </Stack>
            </Paper>
          </Box>
        </Stack>
      </Container>
      </Box>
    </>
  );
}
