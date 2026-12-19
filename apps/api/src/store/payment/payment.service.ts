import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import Stripe from "stripe";
import { createPaymentProvider, type PaymentProvider } from "@openadminjs/payments";
import { PrismaService } from "../../common/prisma.service";
import { pluginRuntime } from "../../plugins/plugin-runtime";
import type { RegisteredPaymentProvider } from "@openadminjs/plugin-sdk";
import { enqueueMailEvent } from "../../mail/mail-outbox";

const hash=(x:string)=>createHash("sha256").update(x).digest("hex");
const providerId = (name:string, id:unknown) => {
 if(typeof id!=="string"||!id.trim()||id.length>256||/[\x00-\x1f]/.test(id))throw new BadRequestException("Invalid provider identifier");
 return name+":"+id;
};
type Buyer={id:string;email?:string};
type Line={productId:string;quantity:number};

function checkoutSessionUrl(session:Stripe.Checkout.Session,order:{id:string;total:number;currency:string},expectedId?:string):string{
 if(typeof session.id!=="string"||!session.id||(expectedId!==undefined&&session.id!==expectedId)||session.metadata?.orderId!==order.id||session.amount_total!==order.total||session.currency?.toUpperCase()!==order.currency)throw new ServiceUnavailableException("Checkout requires reconciliation");
 if(session.status!=="open"||!session.url)throw new ConflictException("Checkout is no longer open");
 let url:URL;
 try{url=new URL(session.url);}catch{throw new ServiceUnavailableException("Checkout requires reconciliation");}
 if(url.protocol!=="https:"||url.username||url.password)throw new ServiceUnavailableException("Checkout requires reconciliation");
 return session.url;
}


export function parseCheckout(body:unknown):{items:Line[];key:string}{
 if(!body||typeof body!=="object"||Array.isArray(body))throw new BadRequestException("Invalid checkout");
 const data=body as Record<string,unknown>;
 if(Object.keys(data).some(k=>!["items","idempotencyKey"].includes(k))||typeof data.idempotencyKey!=="string"||!/^[a-zA-Z0-9_-]{16,80}$/.test(data.idempotencyKey)||!Array.isArray(data.items)||!data.items.length||data.items.length>50)throw new BadRequestException("Invalid checkout items or idempotency key");
 const seen=new Set<string>();const items:Line[]=[];
 for(const item of data.items){
  if(!item||typeof item!=="object"||Object.keys(item).some(k=>!["productId","quantity"].includes(k))||typeof item.productId!=="string"||!item.productId||item.productId.length>128||seen.has(item.productId)||!Number.isSafeInteger(item.quantity)||item.quantity<1||item.quantity>100)throw new BadRequestException("Invalid product or quantity");
  seen.add(item.productId);items.push({productId:item.productId,quantity:item.quantity});
 }
 return {items:items.sort((a,b)=>a.productId.localeCompare(b.productId)),key:data.idempotencyKey};
}
@Injectable()
export class PaymentService {
 private mockProvider?: PaymentProvider;
 private selectedProvider(){return process.env.PAYMENT_PROVIDER ?? (process.env.STRIPE_SECRET_KEY ? "stripe" : "mock");}
 private customProvider(name:string):RegisteredPaymentProvider|undefined {
  if(name==="stripe"||name==="mock")return undefined;
  const provider=pluginRuntime.getPaymentProvider(name);
  if(!provider||process.env.OPENADMIN_COMMERCE_ENABLED!=="1")throw new ForbiddenException("Payment provider unavailable");
  return provider;
 }
 signatureHeader(name:string){return this.customProvider(name)?.signatureHeader ?? (name==="stripe"?"stripe-signature":undefined);}
 private useMock() {
  const provider=this.selectedProvider();
  if(provider==="stripe") return false;
  if(this.customProvider(provider))return false;
  if(provider!=="mock") throw new ForbiddenException("Unknown payment provider");
  if(process.env.OPENADMIN_COMMERCE_ENABLED !== "1" || !["development","test"].includes(process.env.NODE_ENV ?? "")) throw new ForbiddenException("Mock commerce is disabled");
  return true;
 }
 private getMockProvider() { return this.mockProvider ??= createPaymentProvider("mock"); }
 constructor(@Inject(PrismaService) private readonly prisma:PrismaService){}
 private stripeMode(): "test" | "live" {
  const key=process.env.STRIPE_SECRET_KEY;
  if(process.env.OPENADMIN_COMMERCE_ENABLED!=="1"||!process.env.STRIPE_WEBHOOK_SECRET)throw new ForbiddenException("Stripe commerce is disabled");
  if(key?.startsWith("sk_test_")) return "test";
  if(key?.startsWith("sk_live_") && process.env.OPENADMIN_STRIPE_LIVE==="1" && process.env.NODE_ENV==="production") return "live";
  throw new ForbiddenException("Stripe mode is disabled");
 }
 private stripe(){
  this.stripeMode();
  const key=process.env.STRIPE_SECRET_KEY!;
  return new Stripe(key,{apiVersion:"2025-02-24.acacia",timeout:15000,maxNetworkRetries:1});
 }
 private redirectUrl(name:string){
  let url:URL;
  try{url=new URL(process.env[name]??"");}catch{throw new ServiceUnavailableException("Checkout redirect is not configured");}
  const local = ["localhost","127.0.0.1","[::1]"].includes(url.hostname) && url.protocol === "http:" && ["development","test"].includes(process.env.NODE_ENV ?? "");
  if((url.protocol!=="https:"&&!local)||url.username||url.password)throw new ServiceUnavailableException("Checkout redirect must use HTTPS or local development HTTP");
  return url.toString();
 }
 async createCheckout(body:unknown,buyer:Buyer){
  const providerName=this.selectedProvider(), mock=this.useMock(), custom=this.customProvider(providerName);
  const stripe=mock||custom ? null : this.stripe(),success_url=this.redirectUrl("CHECKOUT_SUCCESS_URL"),cancel_url=this.redirectUrl("CHECKOUT_CANCEL_URL");
  const {items,key}=parseCheckout(body);
  const checkoutKey=hash(buyer.id+":"+key),requestHash=hash(JSON.stringify(items));
  let order=await this.prisma.order.findUnique({where:{checkoutKey},include:{items:true}});
  if(!order){
   try{
    order=await this.prisma.$transaction(async tx=>{
     const products=await tx.product.findMany({where:{id:{in:items.map(i=>i.productId)},active:true}});
     if(products.length!==items.length)throw new BadRequestException("Product unavailable");
     const currency=products[0]!.currency.toUpperCase();
     if(!/^[A-Z]{3}$/.test(currency)||products.some(p=>p.currency.toUpperCase()!==currency||!Number.isSafeInteger(p.price)||p.price<=0))throw new BadRequestException("Incompatible price or currency");
     const lines=items.map(i=>{const p=products.find(p=>p.id===i.productId)!;return {productId:p.id,name:p.name,price:p.price,quantity:i.quantity};});
     const total=lines.reduce((s,x)=>s+x.price*x.quantity,0);
     if(!Number.isSafeInteger(total)||total>2147483647)throw new BadRequestException("Order total too large");
     return tx.order.create({data:{userId:buyer.id,email:buyer.email,currency,total,checkoutKey,checkoutRequestHash:requestHash,paymentProvider:providerName,paymentMode:providerName==="stripe"?this.stripeMode():null,items:{create:lines}},include:{items:true}});
    });
   }catch(e){if(!(e instanceof Prisma.PrismaClientKnownRequestError)||e.code!=="P2002")throw e;order=await this.prisma.order.findUnique({where:{checkoutKey},include:{items:true}});}
  }
  if(!order||order.checkoutRequestHash!==requestHash)throw new ConflictException("Idempotency key was used for another cart");
  if((order.paymentProvider && order.paymentProvider!==providerName)||(custom&&!order.paymentProvider))throw new ConflictException("Order belongs to another payment provider");
  if(providerName==="stripe" && (order.paymentMode ?? "test")!==this.stripeMode())throw new ConflictException("Stripe mode does not match order");
  if(custom)return this.customCheckout(custom,order,success_url,cancel_url);
  if(mock) {
   if(order.status!=="pending" && !(order.status==="paid" && order.checkoutSessionId?.startsWith("mock_sess_"))) throw new ConflictException("Order is not pending");
   let sessionId=order.checkoutSessionId;
   if(sessionId && order.status!=="paid") throw new ConflictException("Checkout requires reconciliation");
   if(!sessionId) {
    const result=await this.getMockProvider().createCheckout({orderId:order.id,idempotencyKey:hash("checkout-"+order.id),currency:order.currency,successUrl:success_url,cancelUrl:cancel_url,customerEmail:order.email??undefined,lineItems:order.items.map(i=>({name:i.name,unitAmount:i.price,quantity:i.quantity}))});
    sessionId=await this.prisma.$transaction(async tx=>{
     const changed=await tx.order.updateMany({where:{id:order!.id,status:"pending",checkoutSessionId:null,total:order!.total,currency:order!.currency},data:{status:"paid",checkoutSessionId:result.providerSessionId,paymentIntentId:result.providerSessionId}});
     if(changed.count) {
      await tx.transaction.create({data:{orderId:order!.id,provider:"mock",providerTxId:result.providerSessionId,status:"succeeded",amount:order!.total,currency:order!.currency}});
      await enqueueMailEvent(tx,"order-confirmation",order!.id);
      return result.providerSessionId;
     }
     const current=await tx.order.findUnique({where:{id:order!.id},select:{status:true,checkoutSessionId:true}});
     if(current?.status!=="paid" || !current.checkoutSessionId?.startsWith("mock_sess_")) throw new ConflictException("Checkout requires reconciliation");
     return current.checkoutSessionId;
    });
   }
   if(!sessionId.startsWith("mock_sess_")) throw new ConflictException("Checkout provider mismatch");
   const url=new URL(success_url);url.searchParams.set("session",sessionId);url.searchParams.set("orderId",order.id);
   return {orderId:order.id,checkoutUrl:url.toString()};
  }
  if(!stripe)throw new ServiceUnavailableException("Payment provider unavailable");
  if(order.status!=="pending")throw new ConflictException("Order is not pending");
  // Never create another provider session after one has been persisted.
  if(order.checkoutSessionId){
   let existing:Stripe.Checkout.Session;
   try{existing=await stripe.checkout.sessions.retrieve(order.checkoutSessionId);}catch{throw new ServiceUnavailableException("Checkout requires reconciliation");}
   const checkoutUrl=checkoutSessionUrl(existing,order,order.checkoutSessionId);
   await this.confirmCheckoutLink(order.id,existing.id);
   return {orderId:order.id,checkoutUrl};
  }
  // Stripe retains idempotency keys for at least 24h. Do not retry ambiguous old requests.
  if(Date.now()-order.createdAt.getTime()>3600000)throw new ConflictException("Checkout requires reconciliation");
  let session:Stripe.Checkout.Session;
  try{
   session=await stripe.checkout.sessions.create({mode:"payment",payment_method_types:["card"],line_items:order.items.map(i=>({quantity:i.quantity,price_data:{currency:order!.currency.toLowerCase(),unit_amount:i.price,product_data:{name:i.name}}})),success_url,cancel_url,customer_email:order.email??undefined,metadata:{orderId:order.id},payment_intent_data:{metadata:{orderId:order.id}}},{idempotencyKey:"checkout-"+order.id});
  }catch{throw new ServiceUnavailableException("Checkout requires reconciliation; retry only with the same key");}
  const checkoutUrl=checkoutSessionUrl(session,order);
  try{
   await this.prisma.order.updateMany({where:{id:order.id,status:"pending",checkoutSessionId:null,total:order.total,currency:order.currency},data:{checkoutSessionId:session.id}});
  }catch{throw new ServiceUnavailableException("Checkout requires reconciliation; retry only with the same key");}
  // Another request may have won the conditional write. Never expose an unlinked session.
  await this.confirmCheckoutLink(order.id,session.id);
  return {orderId:order.id,checkoutUrl};
 }
 private async customCheckout(provider:RegisteredPaymentProvider, order:{id:string;status:string;createdAt:Date;checkoutSessionId:string|null;total:number;currency:string;email?:string|null;items:Array<{name:string;price:number;quantity:number}>},successUrl:string,cancelUrl:string){
  if(order.status!=="pending"||Date.now()-order.createdAt.getTime()>3600000)throw new ConflictException("Checkout requires reconciliation");
  let result;
  try {result=await provider.createCheckout({orderId:order.id,idempotencyKey:hash("checkout-"+order.id),currency:order.currency,successUrl,cancelUrl,customerEmail:order.email??undefined,lineItems:order.items.map(i=>({name:i.name,unitAmount:i.price,quantity:i.quantity}))});}
  catch {throw new ServiceUnavailableException("Checkout requires reconciliation; retry only with the same key");}
  const session=providerId(provider.name,result.providerSessionId);
  let url:URL;
  try{url=new URL(result.checkoutUrl);}catch{throw new ServiceUnavailableException("Invalid provider checkout URL");}
  const local=url.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(url.hostname)&&["development","test"].includes(process.env.NODE_ENV??"");
  if((url.protocol!=="https:"&&!local)||url.username||url.password)throw new ServiceUnavailableException("Invalid provider checkout URL");
  if(order.checkoutSessionId&&order.checkoutSessionId!==session)throw new ConflictException("Checkout requires reconciliation");
  if(!order.checkoutSessionId)await this.prisma.order.updateMany({where:{id:order.id,status:"pending",paymentProvider:provider.name,checkoutSessionId:null,total:order.total,currency:order.currency},data:{checkoutSessionId:session}});
  const current=await this.prisma.order.findUnique({where:{id:order.id},select:{status:true,paymentProvider:true,checkoutSessionId:true}});
  if(current?.status!=="pending"||current.paymentProvider!==provider.name||current.checkoutSessionId!==session)throw new ConflictException("Checkout requires reconciliation");
  return {orderId:order.id,checkoutUrl:url.toString()};
 }
 private async confirmCheckoutLink(id:string,sessionId:string){
  let current;
  try{current=await this.prisma.order.findUnique({where:{id},select:{status:true,checkoutSessionId:true}});}
  catch{throw new ServiceUnavailableException("Checkout requires reconciliation");}
  if(!current||current.checkoutSessionId!==sessionId)throw new ServiceUnavailableException("Checkout requires reconciliation");
  if(current.status!=="pending")throw new ConflictException("Order is not pending");
 }
 async handleWebhook(provider:string,raw:Buffer,signature:string){
  const custom=this.customProvider(provider);
  if(custom)return this.customWebhook(custom,raw,signature);
  const stripe=this.stripe();if(provider!=="stripe"||!signature||!raw.length)throw new BadRequestException("Invalid webhook");
  let event:Stripe.Event;try{event=stripe.webhooks.constructEvent(raw,signature,process.env.STRIPE_WEBHOOK_SECRET!);}catch{throw new BadRequestException("Invalid webhook signature");}
  const mode=this.stripeMode();
  if(event.livemode!==(mode==="live"))throw new BadRequestException("Stripe event mode mismatch");
  try{await this.prisma.$transaction(async tx=>{
   await tx.webhookLog.create({data:{provider:"stripe",providerEventId:event.id,eventType:event.type,payload:{id:event.id},status:"processed"}});
   if(event.type==="checkout.session.completed"||event.type==="checkout.session.expired"){
    const session=event.data.object;
    const orderId=session.metadata?.orderId;if(!orderId)throw new BadRequestException("Missing order reference");
    const order=await tx.order.findUnique({where:{id:orderId}});
    if(!order||!order.checkoutSessionId)throw new ServiceUnavailableException("Checkout not reconciled yet");
    if((order.paymentMode ?? "test")!==mode || (order.paymentProvider && order.paymentProvider!=="stripe"))throw new BadRequestException("Stripe order mode mismatch");
    if(order.checkoutSessionId!==session.id||session.amount_total!==order.total||session.currency?.toUpperCase()!==order.currency)throw new BadRequestException("Payment details mismatch");
    if(event.type==="checkout.session.expired"){await tx.order.updateMany({where:{id:order.id,status:"pending"},data:{status:"cancelled"}});return;}
    if(session.payment_status!=="paid"||typeof session.payment_intent!=="string")throw new BadRequestException("Payment not completed");
    const changed=await tx.order.updateMany({where:{id:order.id,status:"pending",checkoutSessionId:session.id,paymentIntentId:null},data:{status:"paid",paymentIntentId:session.payment_intent}});
    if(changed.count){
     await tx.transaction.create({data:{orderId:order.id,provider:"stripe",providerTxId:session.payment_intent,status:"succeeded",amount:order.total,currency:order.currency}});
     await enqueueMailEvent(tx,"order-confirmation",order.id);
    }else{
     const current=await tx.order.findUnique({where:{id:order.id}});
     if(!current||current.paymentIntentId!==session.payment_intent||!["paid","refund_pending","refunded"].includes(current.status))throw new ServiceUnavailableException("Payment requires reconciliation");
    }
   }else if(event.type==="charge.refunded"){
    const charge=event.data.object;if(typeof charge.payment_intent!=="string")return;
    const reference=charge.metadata?.orderId;
    let order=await tx.order.findUnique({where:{paymentIntentId:charge.payment_intent}});
    if(!order&&reference){
     const candidate=await tx.order.findUnique({where:{id:reference}});
     // A signed event can arrive before checkout.session.completed. Roll back its receipt,
     // rather than permanently marking an identified full refund processed.
     if(candidate&&charge.amount_refunded===candidate.total){
      if(charge.currency.toUpperCase()!==candidate.currency||candidate.paymentIntentId&&candidate.paymentIntentId!==charge.payment_intent)throw new BadRequestException("Refund details mismatch");
      if(!candidate.paymentIntentId)throw new ServiceUnavailableException("Payment not reconciled yet");
      order=candidate;
     }
    }
    if(!order)return;
    if((order.paymentMode ?? "test")!==mode || (order.paymentProvider && order.paymentProvider!=="stripe"))throw new BadRequestException("Stripe order mode mismatch");
    if(reference&&reference!==order.id)throw new BadRequestException("Refund details mismatch");
    if(charge.amount_refunded!==order.total)return;
    if(charge.currency.toUpperCase()!==order.currency)throw new BadRequestException("Refund details mismatch");
    const updated=await tx.order.updateMany({where:{id:order.id,paymentIntentId:charge.payment_intent,status:{in:["paid","refund_pending"]}},data:{status:"refunded"}});
    if(updated.count){
     await tx.transaction.create({data:{orderId:order.id,provider:"stripe",providerTxId:charge.id,status:"refunded",amount:order.total,currency:order.currency}});
     await enqueueMailEvent(tx,"order-refunded",order.id);
    }else{
     const current=await tx.order.findUnique({where:{id:order.id}});
     if(!current||current.status!=="refunded"||current.paymentIntentId!==charge.payment_intent)throw new ServiceUnavailableException("Refund requires reconciliation");
    }
   }
  });}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==="P2002"&&await this.prisma.webhookLog.findUnique({where:{providerEventId:event.id}}))return {received:true,duplicate:true};throw e;}
  return {received:true};
 }
 private async customWebhook(provider:RegisteredPaymentProvider,raw:Buffer,signature:string){
  if(!raw.length||!signature)throw new BadRequestException("Missing webhook signature");
  let event;
  try{event=await provider.verifyWebhook(raw,signature);}catch{throw new BadRequestException("Invalid webhook signature");}
  if(event.type==="unknown")return {received:true};
  if(!event.orderId||!event.providerEventId||!Number.isSafeInteger(event.amount)||!event.currency||!event.providerSessionId)throw new BadRequestException("Incomplete payment event");
  const session=providerId(provider.name,event.providerSessionId);
  const transaction=event.providerTransactionId?providerId(provider.name,event.providerTransactionId):null;
  if(["payment.succeeded","payment.refunded"].includes(event.type)&&!transaction)throw new BadRequestException("Missing payment identity");
  const eventId=hash(provider.name+":"+event.providerEventId);
  try{await this.prisma.$transaction(async tx=>{
   const order=await tx.order.findUnique({where:{id:event.orderId!}});
   if(!order||order.paymentProvider!==provider.name||order.checkoutSessionId!==session||order.total!==event.amount||order.currency!==event.currency!.toUpperCase())throw new ServiceUnavailableException("Payment requires reconciliation");
   await tx.webhookLog.create({data:{provider:provider.name,providerEventId:eventId,eventType:event.type,payload:{id:eventId},status:"processed"}});
   if(event.type==="payment.succeeded"){
    const changed=await tx.order.updateMany({where:{id:order.id,paymentProvider:provider.name,status:"pending",checkoutSessionId:session,paymentIntentId:null},data:{status:"paid",paymentIntentId:transaction}});
    if(changed.count){
     await tx.transaction.create({data:{orderId:order.id,provider:provider.name,providerTxId:transaction!,status:"succeeded",amount:order.total,currency:order.currency}});
     await enqueueMailEvent(tx,"order-confirmation",order.id);
    }
    else if(order.paymentIntentId!==transaction||!["paid","refund_pending","refunded"].includes(order.status))throw new ServiceUnavailableException("Payment requires reconciliation");
   }else if(event.type==="payment.refunded"){
    if(order.paymentIntentId!==transaction)throw new ServiceUnavailableException("Refund requires reconciliation");
    const changed=await tx.order.updateMany({where:{id:order.id,paymentProvider:provider.name,paymentIntentId:transaction,status:{in:["paid","refund_pending"]}},data:{status:"refunded"}});
    if(changed.count){
     await tx.transaction.create({data:{orderId:order.id,provider:provider.name,providerTxId:"refund:"+eventId,status:"refunded",amount:order.total,currency:order.currency}});
     await enqueueMailEvent(tx,"order-refunded",order.id);
    }
    else if(order.status!=="refunded")throw new ServiceUnavailableException("Refund requires reconciliation");
   }else if(event.type==="checkout.expired"||event.type==="payment.failed"){
    await tx.order.updateMany({where:{id:order.id,paymentProvider:provider.name,status:"pending",checkoutSessionId:session},data:{status:event.type==="checkout.expired"?"cancelled":"failed"}});
   }else throw new BadRequestException("Unsupported payment event");
  });}catch(error){
   if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2002"&&await this.prisma.webhookLog.findUnique({where:{providerEventId:eventId}}))return {received:true,duplicate:true};
   throw error;
  }
  return {received:true};
 }
 async getOrderStatus(id:string,userId:string){
  const order=await this.prisma.order.findFirst({where:{id,userId},select:{id:true,status:true,total:true,currency:true,createdAt:true,items:{select:{name:true,price:true,quantity:true}}}});
  if(!order)throw new NotFoundException("Order not found");return order;
 }
 async getUserOrders(userId:string,page=1,limit=20){
  if(!Number.isSafeInteger(page)||page<1||page>100000||!Number.isSafeInteger(limit)||limit<1)throw new BadRequestException("Invalid pagination");limit=Math.min(limit,100);
  const [data,total]=await Promise.all([this.prisma.order.findMany({where:{userId},orderBy:{createdAt:"desc"},skip:(page-1)*limit,take:limit,select:{id:true,status:true,total:true,currency:true,createdAt:true}}),this.prisma.order.count({where:{userId}})]);
  return {data,meta:{page,limit,total,pages:Math.ceil(total/limit)||1}};
 }
 async refundOrder(id:string,actorId:string){
  const order=await this.prisma.order.findUnique({where:{id}});
  if(!order)throw new NotFoundException("Payment not found");
  const custom=order?.paymentProvider?this.customProvider(order.paymentProvider):undefined;
  if(custom&&order){
   if(order.status==="refunded"||order.status==="refund_pending")return {ok:true,status:order.status};
   const prefix=custom.name+":";
   if(order.status!=="paid"||!order.paymentIntentId?.startsWith(prefix))throw new ConflictException("Order not refundable");
   const claimed=await this.prisma.$transaction(async tx=>{
    const changed=await tx.order.updateMany({where:{id,status:"paid",paymentProvider:custom.name,paymentIntentId:order.paymentIntentId,total:order.total,currency:order.currency},data:{status:"refund_pending"}});
    if(changed.count)await tx.auditLog.create({data:{userId:actorId,resource:"orders",resourceId:id,action:"refund.requested"}});
    return changed.count;
   });
   if(!claimed)throw new ConflictException("Order not refundable");
   try{
    const refund=await custom.refund({providerTransactionId:order.paymentIntentId.slice(prefix.length),amount:order.total,idempotencyKey:hash("refund-"+id)});
    if(!refund.providerRefundId||refund.amount!==order.total||!["pending","succeeded"].includes(refund.status))throw new Error("Refund requires reconciliation");
   }
   catch{throw new ServiceUnavailableException("Refund pending reconciliation; do not submit another refund");}
   return {ok:true,status:"refund_pending"};
  }
  if(order?.paymentProvider==="mock"||(!order?.paymentProvider&&order?.paymentIntentId?.startsWith("mock_sess_"))) {
   if(process.env.OPENADMIN_COMMERCE_ENABLED!=="1"||!["development","test"].includes(process.env.NODE_ENV??""))throw new ForbiddenException("Mock commerce is disabled");
   if(!order?.paymentIntentId?.startsWith("mock_sess_")) throw new NotFoundException("Mock payment not found");
   if(order.status==="refunded") return {ok:true,status:"refunded"};
   if(order.status!=="paid") throw new ConflictException("Order not refundable");
   const refund=await this.getMockProvider().refund({providerTransactionId:order.paymentIntentId,amount:order.total,idempotencyKey:hash("refund-"+id)});
   await this.prisma.$transaction(async tx=>{
    const changed=await tx.order.updateMany({where:{id,status:"paid",paymentIntentId:order.paymentIntentId,total:order.total},data:{status:"refunded"}});
    if(!changed.count) throw new ConflictException("Order not refundable");
    await tx.transaction.create({data:{orderId:id,provider:"mock",providerTxId:refund.providerRefundId,status:"refunded",amount:order.total,currency:order.currency}});
    await enqueueMailEvent(tx,"order-refunded",id);
    await tx.auditLog.create({data:{userId:actorId,resource:"orders",resourceId:id,action:"refund.completed"}});
   });
   return {ok:true,status:"refunded",refundId:refund.providerRefundId};
  }
  if(!order.paymentIntentId)throw new NotFoundException("Payment not found");
  const stripe=this.stripe();
  if((order.paymentMode ?? "test")!==this.stripeMode() || (order.paymentProvider && order.paymentProvider!=="stripe"))throw new ConflictException("Stripe mode does not match order");
  if(order.status==="refunded")return {ok:true,status:"refunded"};
  if(order.status==="refund_pending")return {ok:true,status:"refund_pending"}; // reconciliation via signed webhook; no second submission
  const claimed=await this.prisma.$transaction(async tx=>{
   const change=await tx.order.updateMany({where:{id,status:"paid",paymentIntentId:order.paymentIntentId,total:order.total,currency:order.currency},data:{status:"refund_pending"}});
   if(change.count)await tx.auditLog.create({data:{userId:actorId,resource:"orders",resourceId:id,action:"refund.requested"}});
   return change.count;
  });
  if(!claimed)throw new ConflictException("Order not refundable");
  try{
   const refund=await stripe.refunds.create({payment_intent:order.paymentIntentId,amount:order.total},{idempotencyKey:"refund-"+id});
   // Keep pending until signed full-refund confirmation. A failed or ambiguous provider
   // response requires operator reconciliation and cannot trigger another refund automatically.
   return {ok:true,status:"refund_pending",refundId:refund.id,providerStatus:refund.status};
  }catch{throw new ServiceUnavailableException("Refund pending reconciliation; do not submit another refund");}
 }
 async listProducts(active=true){
  return this.prisma.product.findMany({where:active?{active:true}:undefined,take:100,orderBy:{createdAt:"desc"},select:{id:true,name:true,slug:true,description:true,price:true,currency:true,imageUrl:true}});
 }
}
