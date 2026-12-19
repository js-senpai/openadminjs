import { ArgumentsHost,Catch,ExceptionFilter,HttpException,Logger } from "@nestjs/common";
type Response = { headersSent:boolean; status(code:number):Response; json(body:unknown):void; getHeader(name:string):unknown };
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);
  catch(exception:unknown,host:ArgumentsHost) {
    if(host.getType()!=="http") throw exception;
    const res=host.switchToHttp().getResponse<Response>();
    if(res.headersSent) return;
    let status=500,code="INTERNAL_ERROR",message:unknown="Internal request failure";
    let details:unknown;
    const safePaymentMessages = new Map([
      ["Checkout requires reconciliation", "PAYMENT_RECONCILIATION_REQUIRED"],
      ["Checkout requires reconciliation; retry only with the same key", "PAYMENT_RECONCILIATION_REQUIRED"],
      ["Payment requires reconciliation", "PAYMENT_RECONCILIATION_REQUIRED"],
      ["Refund requires reconciliation", "REFUND_RECONCILIATION_REQUIRED"],
      ["Refund pending reconciliation; do not submit another refund", "REFUND_RECONCILIATION_REQUIRED"]
    ]);
    if(exception instanceof HttpException){
      status=exception.getStatus();
      const body=exception.getResponse();
      const obj=typeof body==="object"&&body!==null?body as Record<string,unknown>:null;
      if(status<500){code=typeof obj?.code==="string"?obj.code:"HTTP_"+status;message=obj?.message??body;details=obj?.details;}
      else {
        const candidate = typeof body === "string" ? body : typeof obj?.message === "string" ? obj.message : undefined;
        const safeCode = candidate ? safePaymentMessages.get(candidate) : undefined;
        if (status === 503 && safeCode) { code = safeCode; message = candidate!; }
      }
    }else if(exception&&typeof exception==="object"&&"code" in exception){
      const p=(exception as {code:unknown}).code;
      if(p==="P2002"||p==="P2003"){status=409;code="CONFLICT";message="Record conflicts with existing data";}
      if(p==="P2025"){status=404;code="NOT_FOUND";message="Record not found";}
    }
    if(status >= 500) {
      const error = exception instanceof Error ? exception : undefined;
      const errorType = error?.name && /^[A-Za-z][A-Za-z0-9_.]{0,63}$/.test(error.name) ? error.name : "UnknownError";
      const codeValue = exception && typeof exception === "object" && "code" in exception ? (exception as {code?: unknown}).code : undefined;
      const safeCode = typeof codeValue === "string" && /^[A-Z][A-Z0-9_]{0,63}$/.test(codeValue) ? codeValue : undefined;
      const cause = error?.cause;
      const causeError = cause instanceof Error ? cause : undefined;
      const causeType = causeError?.name && /^[A-Za-z][A-Za-z0-9_.]{0,63}$/.test(causeError.name) ? causeError.name : undefined;
      const causeCodeValue = cause && typeof cause === "object" && "code" in cause ? (cause as {code?: unknown}).code : undefined;
      const causeCode = typeof causeCodeValue === "string" && /^[A-Z][A-Z0-9_]{0,63}$/.test(causeCodeValue) ? causeCodeValue : undefined;
      const prefix = error ? error.name + ": " + error.message : undefined;
      const frames = error?.stack?.startsWith(prefix ?? "")
        ? error.stack.slice(prefix!.length).split("\n").filter(line => /^\s+at /.test(line)).slice(0, 12).join("\n")
        : undefined;
      this.logger.error(JSON.stringify({
        event: "api.request.internal_failure",
        requestId: res.getHeader("x-request-id"),
        errorType,
        ...(safeCode ? { errorCode: safeCode } : {}),
        ...(causeType ? { causeType } : {}),
        ...(causeCode ? { causeCode } : {})
      }), frames);
    }
    res.status(status).json({statusCode:status,code,message,requestId:res.getHeader("x-request-id"),...(details===undefined?{}:{details})});
  }
}
