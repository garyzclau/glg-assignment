import { QueueInstance } from "../classes/QueueInstance";
import { OrderMessage } from "../../definitions/messages/OrderMessage";
import { OrdersDatabase } from "../../databases/OrdersDatabase";
import { OrderStatus } from "../../definitions/enums/OrderStatus";
import { OrderDetailsFactory } from "../../definitions/entities/OrderDetails";
import { SimpleQueueService } from "../../services/sqs/SimpleQueueService";

const { SQS_ORDER_INTAKE_QUEUE_NAME, SQS_ORDER_PROCESSING_QUEUE_NAME } = process.env;

export class OrderIntakeInstance extends QueueInstance<OrderMessage> {
  constructor() {
    super({ loggerPrefix: "OrderIntakeInstance", queueName: SQS_ORDER_INTAKE_QUEUE_NAME });
  }

  protected getRequiredMessageFields(): Array<keyof OrderMessage> {
    return ["orderId"];
  }

  /**
   * Generate random order details and update the order in the database.
   * @param message
   * @protected
   */
  protected async process({ orderId }: OrderMessage): Promise<void> {
    const order = await OrdersDatabase.getOrderById(orderId);

    if (!order) throw new Error(`Order not found: ${orderId}`);
    if (!order.details?.items) throw new Error(`Order ${orderId} is missing items`)
    if (order.status !== OrderStatus.PROCESSING) {
      this.logger.warn(`Order ${orderId} is not in PROCESSING state`);
      return;
    }

    const details = OrderDetailsFactory.create(order.details?.items);
    await OrdersDatabase.update(order.orderId, { details });

    this.logger.info(`Order ${orderId} details updated`);
    await SimpleQueueService.sendMessage(SQS_ORDER_PROCESSING_QUEUE_NAME, "Process a receipt from intake", { orderId });
  }
}
