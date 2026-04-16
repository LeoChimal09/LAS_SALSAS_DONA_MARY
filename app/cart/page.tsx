"use client";

import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Divider from "@mui/material/Divider";
import Chip from "@mui/material/Chip";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import DeleteIcon from "@mui/icons-material/Delete";
import Link from "next/link";
import SiteNavbar from "@/components/shared/SiteNavbar";
import CartMiniBar from "@/components/customer/CartMiniBar";
import { useCart } from "@/features/cart/CartContext";

export default function CartPage() {
  const { cart, clearCart, updateOrderLine, removeOrder } = useCart();

  const subtotal = cart.totalPrice;
  const tax = subtotal * 0.08;
  const total = subtotal + tax;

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

  return (
    <>
      <SiteNavbar />
      <CartMiniBar />
      <Box sx={pageBackgroundSx}>
      <Container maxWidth="md" sx={{ py: 3, position: "relative", zIndex: 1 }}>
        <Typography variant="h4" sx={{ mb: 2, fontWeight: 800 }}>Your Cart</Typography>

        {cart.orders.length === 0 ? (
          <Paper sx={{ p: 3 }}>
            <Typography sx={{ mb: 2 }}>Your cart is empty.</Typography>
            <Button component={Link} href="/menu" variant="contained">Go to Menu</Button>
          </Paper>
        ) : (
          <Stack spacing={1.5}>
            {cart.orders.map((order, idx) => (
              <Paper key={order.orderId} sx={{ p: 2, border: "1px solid rgba(200,68,47,0.18)", overflow: "hidden" }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.25 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Chip label={`Order ${idx + 1}`} size="small" sx={{ color: "#fff", backgroundColor: "var(--brand-red)", fontWeight: 700 }} />
                    <Typography sx={{ color: "var(--foreground-muted)", fontSize: "0.9rem" }}>
                      {order.lines.length} item{order.lines.length === 1 ? "" : "s"}
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography sx={{ color: "var(--brand-red)", fontWeight: 700 }}>${order.total.toFixed(2)}</Typography>
                    <Button size="small" color="error" onClick={() => removeOrder(order.orderId)}>Remove</Button>
                  </Stack>
                </Stack>

                <Stack spacing={0} divider={<Divider sx={{ borderColor: "rgba(255,255,255,0.08)" }} />}>
                  {order.lines.map((line) => (
                    <Box key={line.id} sx={{ py: 1.1, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1.2fr auto auto auto" }, gap: { xs: 0.8, sm: 1.5 }, alignItems: "center" }}>
                      <Stack spacing={0.35}>
                        <Typography sx={{ fontWeight: 600 }}>{line.name}</Typography>
                        <Typography sx={{ color: "var(--foreground-muted)", fontSize: "0.85rem" }}>${line.price.toFixed(2)} each</Typography>
                      </Stack>

                      <Stack direction="row" spacing={0.5} alignItems="center" justifyContent={{ xs: "flex-start", sm: "center" }}>
                        <IconButton size="small" onClick={() => updateOrderLine(order.orderId, line.id, line.cartQuantity - 1)} disabled={line.cartQuantity <= 1}>
                          <RemoveIcon fontSize="small" />
                        </IconButton>
                        <Typography sx={{ minWidth: 22, textAlign: "center", fontWeight: 700 }}>{line.cartQuantity}</Typography>
                        <IconButton size="small" onClick={() => updateOrderLine(order.orderId, line.id, line.cartQuantity + 1)}>
                          <AddIcon fontSize="small" />
                        </IconButton>
                      </Stack>

                      <Typography sx={{ fontWeight: 700, textAlign: { xs: "left", sm: "right" } }}>${(line.price * line.cartQuantity).toFixed(2)}</Typography>

                      <IconButton size="small" color="error" onClick={() => updateOrderLine(order.orderId, line.id, 0)} sx={{ justifySelf: { xs: "flex-start", sm: "end" } }}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ))}
                </Stack>
              </Paper>
            ))}

            <Paper sx={{ p: 2 }}>
              <Stack spacing={0.5}>
                <Stack direction="row" justifyContent="space-between"><Typography>Subtotal</Typography><Typography>${subtotal.toFixed(2)}</Typography></Stack>
                <Stack direction="row" justifyContent="space-between"><Typography>Tax</Typography><Typography>${tax.toFixed(2)}</Typography></Stack>
                <Stack direction="row" justifyContent="space-between"><Typography sx={{ fontWeight: 700 }}>Total</Typography><Typography sx={{ fontWeight: 700 }}>${total.toFixed(2)}</Typography></Stack>
              </Stack>
            </Paper>

            <Stack direction="row" spacing={1}>
              <Button component={Link} href="/checkout" variant="contained">Checkout</Button>
              <Button component={Link} href="/menu" variant="outlined">Continue</Button>
              <Button onClick={clearCart} variant="outlined" color="error">Clear</Button>
            </Stack>
          </Stack>
        )}
      </Container>
      </Box>
    </>
  );
}
