import { Router, type Request } from 'express';
import { z } from 'zod';
import {
  adjustmentInputSchema,
  inventoryItemInputSchema,
  inventoryItemUpdateSchema,
  inventoryListQuerySchema,
  paginationQuerySchema,
  purchaseInputSchema,
  supplierInputSchema,
  transactionQuerySchema,
  type AdjustmentInput,
  type InventoryItemInput,
  type InventoryItemUpdate,
  type InventoryListQuery,
  type PurchaseInput,
  type SupplierInput,
  type TransactionQuery,
} from '@khas/shared';
import { created, ok, paged } from '../../lib/http.js';
import { authorize } from '../../middleware/authenticate.js';
import { input, validate } from '../../middleware/validate.js';
import * as svc from './inventory.service.js';

const idParams = z.object({ id: z.uuid() });
const id = (req: Request) => input<{ id: string }>(req.valid.params).id;
/** Purchase costs are restricted to finance-permitted roles (spec §9). */
const showCost = (req: Request) => req.user!.permissions.has('finance:read');

export const inventoryRouter = Router();
const read = authorize('inventory:read');
const write = authorize('inventory:write');

inventoryRouter.get(
  '/inventory-items',
  read,
  validate({ query: inventoryListQuerySchema }),
  async (req, res) => {
    const q = input<InventoryListQuery>(req.valid.query);
    const { rows, total } = await svc.listItems(q);
    paged(
      res,
      rows.map((r) => svc.itemView(r, { showCost: showCost(req) })),
      { page: q.page, pageSize: q.pageSize, total },
    );
  },
);
inventoryRouter.get(
  '/inventory-items/:id',
  read,
  validate({ params: idParams }),
  async (req, res) => {
    ok(res, svc.itemView(await svc.getItem(id(req)), { showCost: showCost(req) }));
  },
);
inventoryRouter.post(
  '/inventory-items',
  write,
  validate({ body: inventoryItemInputSchema }),
  async (req, res) => {
    created(
      res,
      svc.itemView(await svc.createItem(req, input<InventoryItemInput>(req.valid.body)), {
        showCost: showCost(req),
      }),
    );
  },
);
inventoryRouter.patch(
  '/inventory-items/:id',
  write,
  validate({ params: idParams, body: inventoryItemUpdateSchema }),
  async (req, res) => {
    const row = await svc.updateItem(req, id(req), input<InventoryItemUpdate>(req.valid.body));
    ok(res, svc.itemView(row, { showCost: showCost(req) }));
  },
);

inventoryRouter.get('/suppliers', read, async (_req, res) => {
  ok(res, await svc.listSuppliers());
});
inventoryRouter.post(
  '/suppliers',
  write,
  validate({ body: supplierInputSchema }),
  async (req, res) => {
    created(res, await svc.createSupplier(req, input<SupplierInput>(req.valid.body)));
  },
);
inventoryRouter.patch(
  '/suppliers/:id',
  write,
  validate({ params: idParams, body: supplierInputSchema.partial() }),
  async (req, res) => {
    ok(res, await svc.updateSupplier(req, id(req), input<Partial<SupplierInput>>(req.valid.body)));
  },
);

// Purchases carry costs → finance permission as well.
inventoryRouter.get(
  '/purchases',
  write,
  authorize('finance:read'),
  validate({ query: paginationQuerySchema }),
  async (req, res) => {
    const { page, pageSize } = input<{ page: number; pageSize: number }>(req.valid.query);
    const { data, total } = await svc.listPurchases(page, pageSize);
    paged(res, data, { page, pageSize, total });
  },
);
inventoryRouter.get(
  '/purchases/:id',
  write,
  authorize('finance:read'),
  validate({ params: idParams }),
  async (req, res) => {
    ok(res, await svc.getPurchase(id(req)));
  },
);
inventoryRouter.post(
  '/purchases',
  write,
  validate({ body: purchaseInputSchema }),
  async (req, res) => {
    created(res, await svc.recordPurchase(req, input<PurchaseInput>(req.valid.body)));
  },
);

inventoryRouter.post(
  '/inventory/adjustments',
  write,
  validate({ body: adjustmentInputSchema }),
  async (req, res) => {
    const row = await svc.adjustStock(req, input<AdjustmentInput>(req.valid.body));
    created(res, svc.itemView(row, { showCost: showCost(req) }));
  },
);

inventoryRouter.get(
  '/inventory/transactions',
  read,
  validate({ query: transactionQuerySchema }),
  async (req, res) => {
    const q = input<TransactionQuery>(req.valid.query);
    const { data, total } = await svc.listTransactions(q, { showCost: showCost(req) });
    paged(res, data, { page: q.page, pageSize: q.pageSize, total });
  },
);
