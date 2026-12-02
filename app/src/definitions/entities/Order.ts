import { randomUUID } from "node:crypto";

import { OrderStatus } from "../enums/OrderStatus";
import { OrderDetails } from "./OrderDetails";

export interface Order {
  orderId: string;
  userId: string;
  amount: number;
  referenceId: string;
  status: OrderStatus;
  createdAt: number;
  updatedAt: number;
  receiptFilePath?: string;
  details?: OrderDetails | Pick<OrderDetails, "items">;
  completedAt?: number;
}

export class OrderFactory {
  public static createOrder(
    params: Pick<Order, "userId" | "referenceId" | "amount"> & { items: OrderDetails["items"] }
  ): Order {
    return {
      orderId: randomUUID(),
      userId: params.userId,
      referenceId: params.referenceId,
      amount: params.amount,
      details: { items: params.items },
      status: OrderStatus.PROCESSING,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }
}
