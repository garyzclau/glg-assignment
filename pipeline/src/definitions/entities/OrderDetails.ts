import { Chance } from 'chance';

export interface OrderDetails {
  customer: {
    name: string;
    email: string;
    address: {
      street: string;
      city: string;
      state: string;
      country: string;
      zip: string;
    }
  }
  items: {
    name: string;
    quantity: number;
    price: number;
  }[];
}

export class OrderDetailsFactory {
  public static create(items: OrderDetails["items"]): OrderDetails {
    const chance = new Chance();

    return {
      customer: {
        name: chance.name(),
        email: chance.email(),
        address: {
          street: chance.address(),
          city: chance.city(),
          state: chance.state(),
          country: chance.country(),
          zip: chance.zip(),
        }
      },
      items
    }
  }
}
