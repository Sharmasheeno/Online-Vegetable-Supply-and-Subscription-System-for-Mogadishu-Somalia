import { Router } from 'express';
import {
  adminCreateUser, deleteUser, forgotPassword, getCurrentUser, listUsers, login, register, resetPassword, updateUser,
  supplierListRestaurants, supplierCreateRestaurant, supplierUpdateRestaurant, supplierDeleteRestaurant,
  restaurantListAgents, restaurantCreateAgent, restaurantUpdateAgent, restaurantDeleteAgent,
} from '../controllers/auth.controller';
import { requireAuth, requireRole } from '../middlewares/auth';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/me', requireAuth, getCurrentUser);

// Admin: full CRUD on all users
router.get('/users', requireAuth, requireRole(["ADMIN"]), listUsers);
router.post('/admin/create-user', requireAuth, requireRole(["ADMIN"]), adminCreateUser);
router.put('/admin/users/:id', requireAuth, requireRole(["ADMIN"]), updateUser);
router.delete('/admin/users/:id', requireAuth, requireRole(["ADMIN"]), deleteUser);

// Supplier: CRUD on Restaurant users only
router.get('/supplier/restaurants', requireAuth, requireRole(["SUPPLIER"]), supplierListRestaurants);
router.post('/supplier/create-restaurant', requireAuth, requireRole(["SUPPLIER"]), supplierCreateRestaurant);
router.put('/supplier/restaurants/:id', requireAuth, requireRole(["SUPPLIER"]), supplierUpdateRestaurant);
router.delete('/supplier/restaurants/:id', requireAuth, requireRole(["SUPPLIER"]), supplierDeleteRestaurant);

// Restaurant: CRUD on Delivery Agent users only (consumed by Flutter mobile app)
router.get('/restaurant/agents', requireAuth, requireRole(["RESTAURANT"]), restaurantListAgents);
router.post('/restaurant/create-agent', requireAuth, requireRole(["RESTAURANT"]), restaurantCreateAgent);
router.put('/restaurant/agents/:id', requireAuth, requireRole(["RESTAURANT"]), restaurantUpdateAgent);
router.delete('/restaurant/agents/:id', requireAuth, requireRole(["RESTAURANT"]), restaurantDeleteAgent);

export default router;
