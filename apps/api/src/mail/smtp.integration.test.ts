import { createServer } from "node:net";
import type { AddressInfo } from "node:net";
import { expect, it } from "vitest";
import { MailService } from "./mail.service";

it.skipIf(process.env.OPENADMIN_SMTP_TEST !== "1")("sends rendered mail through a local SMTP transport", async () => {
  const messages: string[] = [];
  let rejectRecipient = false;
  const server = createServer(socket => {
    socket.setEncoding("utf8");
    socket.write("220 localhost QA SMTP\r\n");
    let pending = "";
    let data = false;
    let message = "";
    socket.on("data", chunk => {
      pending += chunk;
      let end: number;
      while ((end = pending.indexOf("\r\n")) !== -1) {
        const line = pending.slice(0, end);
        pending = pending.slice(end + 2);
        if (data) {
          if (line === ".") {
            messages.push(message); message = ""; data = false;
            socket.write("250 Message accepted\r\n");
          } else message += line.replace(/^\.\./, ".") + "\r\n";
        } else if (/^(EHLO|HELO) /i.test(line)) socket.write("250-localhost\r\n250 8BITMIME\r\n");
        else if (/^RCPT TO:/i.test(line) && rejectRecipient) socket.write("550 Recipient rejected\r\n");
        else if (/^(MAIL FROM:|RCPT TO:|RSET)/i.test(line)) socket.write("250 OK\r\n");
        else if (/^DATA$/i.test(line)) { data = true; socket.write("354 End with dot\r\n"); }
        else if (/^QUIT$/i.test(line)) socket.end("221 Bye\r\n");
        else socket.write("500 Unknown command\r\n");
      }
    });
  });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  const settings: Record<string, string> = {
    SMTP_HOST: "127.0.0.1", SMTP_PORT: String((server.address() as AddressInfo).port),
    SMTP_FROM: "sender@example.test", APP_URL: "https://admin.example.test", APP_NAME: "QA"
  };
  const mail = new MailService({ get: (name: string) => settings[name] } as never, {} as never);
  try {
    const sent = await mail.sendWelcome("recipient@example.test", "Operator");
    expect(sent.accepted).toEqual(["recipient@example.test"]);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain("recipient@example.test");
    rejectRecipient = true;
    await expect(mail.sendWelcome("rejected@example.test", "Operator")).rejects.toThrow();
    expect(messages).toHaveLength(1);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}, 30000);
