'use client';
import { ConfigProvider, App } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import './globals.css';

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <head>
        <title>广州OPC园区平台</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body>
        <ConfigProvider locale={zhCN} theme={{
          token: {
            colorPrimary: '#1677ff',
            borderRadius: 8,
          },
        }}>
          <App>{children}</App>
        </ConfigProvider>
      </body>
    </html>
  );
}
