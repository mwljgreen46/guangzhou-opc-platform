'use client';
import { useState, useEffect } from 'react';
import { Form, Input, Button, Card, Typography, Space, Divider, Alert, Tag } from 'antd';
import { UserOutlined, LockOutlined, BankOutlined } from '@ant-design/icons';
import { useRouter } from 'next/navigation';
import { apiPost, setToken, setUser, getToken, getUser, isAdmin } from '../../lib/api';

const { Title, Text } = Typography;

const TEST_ACCOUNTS = [
  { label: '平台管理员', mobile: '13800000001', password: 'Admin@2026', role: 'PLATFORM_ADMIN', color: 'red' },
  { label: '海珠区运营', mobile: '13800000002', password: 'Admin@2026', role: 'DISTRICT_ADMIN', color: 'orange' },
  { label: '琶洲园区管理', mobile: '13800000003', password: 'Admin@2026', role: 'PARK_ADMIN', color: 'blue' },
  { label: '企业管理员', mobile: '13800000004', password: 'Demo@2026', role: 'ORG_ADMIN', color: 'green' },
  { label: '企业成员', mobile: '13800000005', password: 'Demo@2026', role: 'ORG_MEMBER', color: 'cyan' },
];

export default function LoginPage() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    const token = getToken();
    if (token) {
      const user = getUser();
      router.replace(isAdmin(user) ? '/admin/dashboard' : '/dashboard');
    }
  }, []);

  async function onFinish({ mobile, password }) {
    setLoading(true);
    setError('');
    try {
      const res = await apiPost('/api/auth/login', { mobile, password });
      setToken(res.data.accessToken);
      setUser(res.data.user);
      const user = res.data.user;
      router.push(isAdmin(user) ? '/admin/dashboard' : '/dashboard');
    } catch (e) {
      setError(e.message || '登录失败');
    } finally {
      setLoading(false);
    }
  }

  function quickLogin(mobile, password) {
    form.setFieldsValue({ mobile, password });
    form.submit();
  }

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #1677ff 0%, #0958d9 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Card style={{ width: 440, borderRadius: 16, boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }} bodyStyle={{ padding: 40 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ width: 64, height: 64, background: '#1677ff', borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', fontSize: 32 }}>
            <BankOutlined style={{ color: '#fff' }} />
          </div>
          <Title level={3} style={{ margin: 0, color: '#1a1a1a' }}>广州OPC园区平台</Title>
          <Text type="secondary" style={{ fontSize: 13 }}>一人公司 · AI工作台 · 园区服务</Text>
        </div>

        {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 16 }} />}

        <Form form={form} onFinish={onFinish} layout="vertical" size="large">
          <Form.Item name="mobile" rules={[{ required: true, message: '请输入手机号' }]}>
            <Input prefix={<UserOutlined />} placeholder="手机号" />
          </Form.Item>
          <Form.Item name="password" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="密码" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} block style={{ height: 44, borderRadius: 8, fontSize: 16 }}>
            登录
          </Button>
        </Form>

        <Divider style={{ margin: '24px 0 16px' }}>
          <Text type="secondary" style={{ fontSize: 12 }}>Demo 测试账号快捷登录</Text>
        </Divider>

        <Space wrap size={[8, 8]} style={{ width: '100%' }}>
          {TEST_ACCOUNTS.map(acc => (
            <Tag
              key={acc.mobile}
              color={acc.color}
              style={{ cursor: 'pointer', padding: '4px 10px', borderRadius: 6, fontSize: 12 }}
              onClick={() => quickLogin(acc.mobile, acc.password)}
            >
              {acc.label}
            </Tag>
          ))}
        </Space>

        <div style={{ marginTop: 16, padding: 12, background: '#f5f5f5', borderRadius: 8, fontSize: 12, color: '#666' }}>
          <strong>密码说明：</strong>管理员账号密码 Admin@2026 · 企业账号密码 Demo@2026
        </div>
      </Card>
    </div>
  );
}
