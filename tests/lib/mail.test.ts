import { createServer } from "node:net";
import type { AddressInfo } from "node:net";
import { beforeEach, expect, test } from "vitest";
import { mailConfigured, sendMail } from "@/lib/mail";
import { setEnv } from "../helpers/fakes";

beforeEach(() => {
  setEnv({ SMTP_HOST: "", SMTP_USER: "", SMTP_PASS: "", SMTP_FROM: "" });
});

test("SMTP kullanıcısı varken şifre boşsa yapılandırılmış sayılmaz", () => {
  setEnv({
    SMTP_HOST: "smtp.gmail.com",
    SMTP_USER: "kisi@ornek.test",
    SMTP_PASS: "",
    SMTP_FROM: "kisi@ornek.test",
  });
  expect(mailConfigured()).toBe(false);

  setEnv({
    SMTP_HOST: "smtp.gmail.com",
    SMTP_USER: "kisi@ornek.test",
    SMTP_PASS: "abcdefghijklmnop",
    SMTP_FROM: "kisi@ornek.test",
  });
  expect(mailConfigured()).toBe(true);
});

test("sendMail gerçek SMTP sunucusuna kimlik doğrulamalı Türkçe e-posta iletir", async () => {
  const received: string[] = [];
  let authed = "";
  const server = createServer((socket) => {
    socket.setEncoding("utf8");
    socket.write("220 localhost ESMTP\r\n");
    let inData = false;
    let buf = "";
    socket.on("data", (chunk: string) => {
      buf += chunk;
      if (inData) {
        if (buf.includes("\r\n.\r\n")) {
          received.push(buf.split("\r\n.\r\n")[0]);
          buf = "";
          inData = false;
          socket.write("250 2.0.0 Ok: queued as test-1\r\n");
        }
        return;
      }
      const lines = buf.split("\r\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (/^(EHLO|HELO)/i.test(line)) {
          socket.write("250-localhost\r\n250 AUTH PLAIN\r\n");
        } else if (line.startsWith("AUTH PLAIN ")) {
          authed = Buffer.from(line.slice(11), "base64").toString("utf8");
          socket.write("235 2.7.0 Authentication successful\r\n");
        } else if (/^(MAIL FROM|RCPT TO):/i.test(line)) {
          received.push(line);
          socket.write("250 2.1.0 Ok\r\n");
        } else if (/^DATA$/i.test(line)) {
          inData = true;
          socket.write("354 End data with <CR><LF>.<CR><LF>\r\n");
        } else if (/^QUIT$/i.test(line)) {
          socket.write("221 Bye\r\n");
          socket.end();
        }
      }
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  try {
    setEnv({
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: String(port),
      SMTP_USER: "gonderen@ornek.test",
      SMTP_PASS: "gizlisifre123456",
      SMTP_FROM: "gonderen@ornek.test",
    });
    const res = await sendMail({
      to: ["alici@ornek.test"],
      subject: "Toplantı Özeti",
      text: "Şğüşıöç kararlar hazır.",
    });
    expect(res.messageId).toBeTruthy();
    expect(authed).toBe("\0gonderen@ornek.test\0gizlisifre123456");
    expect(received.join("\n")).toContain("RCPT TO:<alici@ornek.test>");
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
