import { Router } from "express";
import {
  createCategory,
  createProduct,
  deleteProduct,
  getProductById,
  listCategories,
  listProducts,
  updateProduct,
  hardDeleteProduct,
} from "../controllers/products.controller";
import { optionalAuth, requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

router.get("/categories", listCategories);
router.post("/categories", requireAuth, requireRole(["ADMIN", "SUPPLIER"]), createCategory);

router.get("/", optionalAuth, listProducts);
router.get("/:id", getProductById);
router.post("/", requireAuth, requireRole(["ADMIN", "SUPPLIER"]), createProduct);
router.put("/:id", requireAuth, requireRole(["ADMIN", "SUPPLIER"]), updateProduct);
router.delete("/:id", requireAuth, requireRole(["ADMIN", "SUPPLIER"]), deleteProduct);
router.delete("/:id/hard", requireAuth, requireRole(["ADMIN", "SUPPLIER"]), hardDeleteProduct);

export default router;
