import assert from "node:assert/strict";
import { mock, test } from "node:test";
import type { Request, Response } from "express";

import { OrdersDatabase } from "../src/databases/OrdersDatabase";
import { OrderFactory, type Order } from "../src/definitions/entities/Order";
import { OrderStatus } from "../src/definitions/enums/OrderStatus";
import { SimpleQueueService } from "../src/services/sqs/SimpleQueueService";

process.env.SQS_ORDER_INTAKE_QUEUE_NAME = "order-intake-queue";

const body = {
  userId: "test-user",
  referenceId: "test-reference",
  items: [
    { name: "Notebook", quantity: 3, price: 7.50 },
    { name: "Pen Set", quantity: 2, price: 9.75 },
  ],
};

function mockResponse() {
  const json = mock.fn((_body: unknown) => {});
  const status = mock.fn((_status: number) => ({ json }));
  return { status, json };
}

test("createOrder rejects a missing user ID", async (t) => {
  const { OrdersController } = await import("../src/controllers/orders/OrdersController");
  const lookup = t.mock.method(OrdersDatabase, "getOrderByReferenceId", async () => null);
  const save = t.mock.method(OrdersDatabase, "createOrder", async () => {});
  const enqueue = t.mock.method(SimpleQueueService, "sendMessage", async () => {});
  const res = mockResponse();

  await new OrdersController().createOrder(
    { body: { referenceId: body.referenceId, items: body.items } } as Request,
    res as unknown as Response
  );

  assert.deepEqual(res.status.mock.calls[0].arguments, [400]);
  assert.deepEqual(res.json.mock.calls[0].arguments, [{ success: false, message: "USER_ID_REQUIRED" }]);
  assert.equal(lookup.mock.callCount(), 0);
  assert.equal(save.mock.callCount(), 0);
  assert.equal(enqueue.mock.callCount(), 0);
});

test("createOrder rejects a duplicate reference ID", async (t) => {
  const { OrdersController } = await import("../src/controllers/orders/OrdersController");
  const existing = OrderFactory.createOrder({ ...body, amount: 42 });
  const lookup = t.mock.method(OrdersDatabase, "getOrderByReferenceId", async () => existing);
  const save = t.mock.method(OrdersDatabase, "createOrder", async () => {});
  const enqueue = t.mock.method(SimpleQueueService, "sendMessage", async () => {});
  const res = mockResponse();

  await new OrdersController().createOrder({ body } as Request, res as unknown as Response);

  assert.deepEqual(lookup.mock.calls[0].arguments, [body.referenceId]);
  assert.deepEqual(res.status.mock.calls[0].arguments, [400]);
  assert.deepEqual(res.json.mock.calls[0].arguments, [{ success: false, message: "ORDER_ALREADY_EXISTS" }]);
  assert.equal(save.mock.callCount(), 0);
  assert.equal(enqueue.mock.callCount(), 0);
});

test("createOrder saves the order and queues it for intake", async (t) => {
  const { OrdersController } = await import("../src/controllers/orders/OrdersController");
  t.mock.method(OrdersDatabase, "getOrderByReferenceId", async () => null);
  const save = t.mock.method(OrdersDatabase, "createOrder", async (_order: Order) => {});
  const enqueue = t.mock.method(SimpleQueueService, "sendMessage", async () => {});
  const res = mockResponse();

  await new OrdersController().createOrder({ body } as Request, res as unknown as Response);

  assert.deepEqual(res.status.mock.calls[0].arguments, [200]);
  assert.equal(save.mock.callCount(), 1);
  const [order] = save.mock.calls[0].arguments;
  assert.equal(order.userId, body.userId);
  assert.equal(order.referenceId, body.referenceId);
  assert.equal(order.status, OrderStatus.PROCESSING);
  assert.equal(order.amount, 42);
  assert.deepEqual(order.details, { items: body.items });
  assert.equal(enqueue.mock.callCount(), 1);
  assert.deepEqual(enqueue.mock.calls[0].arguments, [
    "order-intake-queue",
    "Placing order from API",
    { orderId: order.orderId },
  ]);
  assert.deepEqual(res.json.mock.calls[0].arguments, [{ success: true, order }]);
});
