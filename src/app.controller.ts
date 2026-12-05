import { Controller, Get, Header } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('demo')
  @Header('Content-Type', 'text/html; charset=utf-8')
  getDemo(): string {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>Modbus Status Demo</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; }
    button { padding: 8px 16px; font-size: 14px; cursor: pointer; }
    input { padding: 8px; font-size: 14px; width: 120px; margin-right: 8px; }
    pre { margin-top: 16px; padding: 12px; background: #f5f5f5; border: 1px solid #ddd; border-radius: 6px; white-space: pre-wrap; }
    section { margin-top: 32px; }
  </style>
</head>
<body>
  <h1>Modbus Status Demo</h1>
  <button id="btn">查询 /modbus/status</button>
  <pre id="output">点击按钮查看结果</pre>

  <section>
    <h2>调节温度</h2>
    <input id="tempInput" type="number" step="1" min="16" max="33" inputmode="numeric" placeholder="目标温度 ℃" />
    <button id="tempBtn">设定温度</button>
    <pre id="tempOutput">输入温度后点击按钮</pre>
  </section>
  <script>
    function render(el, text) {
      try {
        el.textContent = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        el.textContent = text;
      }
    }

    const output = document.getElementById('output');
    document.getElementById('btn').addEventListener('click', async () => {
      output.textContent = '请求中...';
      try {
        const res = await fetch('/modbus/status');
        render(output, await res.text());
      } catch (err) {
        output.textContent = '请求失败: ' + err.message;
      }
    });

    const tempOutput = document.getElementById('tempOutput');
    const tempInput = document.getElementById('tempInput');
    // 仅允许整数：拦截小数点/科学计数法等输入，并过滤非数字字符
    tempInput.addEventListener('keydown', (e) => {
      if (['.', ',', 'e', 'E', '+', '-'].includes(e.key)) {
        e.preventDefault();
      }
    });
    tempInput.addEventListener('input', () => {
      tempInput.value = tempInput.value.replace(/\D/g, '');
    });
    document.getElementById('tempBtn').addEventListener('click', async () => {
      const value = tempInput.value;
      if (value === '') {
        tempOutput.textContent = '请先输入温度值';
        return;
      }
      tempOutput.textContent = '写入中...';
      try {
        const res = await fetch('/modbus/temperature', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ temperature: Number(value) }),
        });
        render(tempOutput, await res.text());
      } catch (err) {
        tempOutput.textContent = '请求失败: ' + err.message;
      }
    });
  </script>
</body>
</html>`;
  }
}
