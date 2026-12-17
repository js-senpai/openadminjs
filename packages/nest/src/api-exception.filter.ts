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
    if(exception instanceof HttpException){
      status=exception.getStatus();
      const body=exception.getResponse();
      const obj=typeof body==="object"&&body!==null?body as Record<string,unknown>:null;
      if(status<500){code=typeof obj?.code==="string"?obj.code:"HTTP_"+status;message=obj?.message??body;details=obj?.details;}
    }else if(exception&&typeof exception==="object"&&"code" in exception){
      const p=(exception as {code:unknown}).code;
      if(p==="P2002"||p==="P2003"){status=409;code="CONFLICT";message="Record conflicts with existing data";}
      if(p==="P2025"){status=404;code="NOT_FOUND";message="Record not found";}
      if(p==="P1008"||p==="P2024"||p==="P2034"){status=503;code="DATABASE_UNAVAILABLE";message="Database temporarily unavailable";}
    }
    if(status>=500){
      // Do not log exception messages, SQL, metadata, request bodies or tokens.
      const p=exception&&typeof exception==="object"&&"code" in exception?(exception as {code:unknown}).code:undefined;
      const prismaCode=typeof p==="string"&&/^P\d{4}$/.test(p)?p:"unknown";
      const frames=exception instanceof Error && typeof exception.stack==="string"
        ? exception.stack.split("\n").slice(1).filter(line=>/^\s+at [\w.$<> ]* ?\(?[\w./\\:@-]+:\d+:\d+\)?$/.test(line)).slice(0,8).join("\n")
        : undefined;
      this.logger.error(`Request failed: status=${status} code=${code} prisma=${prismaCode}`,frames);
    }
    res.status(status).json({statusCode:status,code,message,requestId:res.getHeader("x-request-id"),...(details===undefined?{}:{details})});
  }
}
