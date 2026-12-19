import {afterEach,describe,it,expect,vi} from "vitest";
import {NotFoundException} from "@nestjs/common";
import {PaymentService,parseCheckout} from "./payment.service";
afterEach(()=>vi.unstubAllEnvs());
describe("checkout contract",()=>{
 const key="unique-checkout-key";
 it("rejects client prices and redirect URLs",()=>{expect(()=>parseCheckout({idempotencyKey:key,items:[{productId:"p1",quantity:1,price:1}]})).toThrow();expect(()=>parseCheckout({idempotencyKey:key,items:[{productId:"p1",quantity:1}],successUrl:"https://example.test"})).toThrow()});
 it("rejects negative, fractional and duplicate quantities",()=>{for(const quantity of [-1,0,1.5,101])expect(()=>parseCheckout({idempotencyKey:key,items:[{productId:"p1",quantity}]})).toThrow();expect(()=>parseCheckout({idempotencyKey:key,items:[{productId:"p1",quantity:1},{productId:"p1",quantity:1}]})).toThrow()});
 it("normalizes cart order for idempotency",()=>expect(parseCheckout({idempotencyKey:key,items:[{productId:"b",quantity:1},{productId:"a",quantity:2}]}).items.map(x=>x.productId)).toEqual(["a","b"]));
});

it("reports a missing refund order before checking whether Stripe is configured", async () => {
 const findUnique=vi.fn().mockResolvedValue(null);
 const service=new PaymentService({order:{findUnique}} as never);
 vi.stubEnv("PAYMENT_PROVIDER","stripe");
 vi.stubEnv("OPENADMIN_COMMERCE_ENABLED","0");
 await expect(service.refundOrder("missing","admin")).rejects.toBeInstanceOf(NotFoundException);
 expect(findUnique).toHaveBeenCalledWith({where:{id:"missing"}});
});
