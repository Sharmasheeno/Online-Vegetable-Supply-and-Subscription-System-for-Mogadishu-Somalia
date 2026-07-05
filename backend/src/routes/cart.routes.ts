import { Router } from "express";
import { addCartItem, clearCart, getMyCart, removeCartItem, updateCartItem } from "../controllers/cart.controller";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

router.use(requireAuth, requireRole(["RESTAURANT"]));
router.get("/me", getMyCart);
router.post("/items", addCartItem);
router.put("/items/:itemId", updateCartItem);
router.delete("/items/:itemId", removeCartItem);
router.delete("/me", clearCart);

export default router;
