'use client';
import { useState, useEffect } from 'react';
import { Layout, Menu, Avatar, Dropdown, Space, Typography, Badge, Button } from 'antd';
import {
  HomeOutlined, FileTextOutlined, WalletOutlined, RobotOutlined,
  CustomerServiceOutlined, CalendarOutlined, LogoutOutlined, UserOutlined,
  BankOutlined, MenuFoldOutlined, MenuUnfoldOutlined
} from '@ant-design/icons';
import { useRouter, usePathname } from 'next/navigation';
import { getUser, removeToken, formatTokens } from '../../lib/api';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

const NAV_ITEMS = [
  { key: '/dashboard', icon: <HomeOutlined />, label: '工作台首页' },
  { key: '/apply', icon: <FileTextOutlined />, label: '入驻申请' },
  { key: '/policies', icon: <BankOutlined />, label: '政策中心' },
  { key: '/workbench', icon: <RobotOutlined />, label: 'AI工作台' },
  { key: '/services', icon: <CustomerServiceOutlined />, label: '服务工单' },
  { key: '/resources', icon: <CalendarOutlined />, label: '资源活动' },
];

export default function PortalLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [user, setUser] = useState(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const u = getUser();
    if (!u) { router.replace('/login'); return; }
    setUser(u);
  }, []);

  function logout() {
    removeToken();
    router.replace('/login');
  }

  const userMenuItems = [
    { key: 'admin', label: '切换运营端', icon: <BankOutlined />, onClick: () => router.push('/admin/dashboard') },
    { type: 'divider' },
    { key: 'logout', label: '退出登录', icon: <LogoutOutlined />, danger: true, onClick: logout },
  ];

  const org = user?.memberships?.[0];
  const tokens = user?.walletSummary?.availableTokens;

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        trigger={null}
        width={200}
        style={{ background: '#fff', borderRight: '1px solid #f0f0f0', position: 'fixed', height: '100vh', zIndex: 100 }}
      >
        <div style={{ padding: '16px 16px 8px', borderBottom: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 32, height: 32, background: '#1677ff', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <BankOutlined style={{ color: '#fff', fontSize: 16 }} />
          </div>
          {!collapsed && <Text strong style={{ fontSize: 14 }}>OPC园区平台</Text>}
        </div>
        <Menu
          mode="inline"
          selectedKeys={[pathname]}
          items={NAV_ITEMS}
          style={{ border: 'none', marginTop: 8 }}
          onClick={({ key }) => router.push(key)}
        />
      </Sider>

      <Layout style={{ marginLeft: collapsed ? 80 : 200, transition: 'margin-left 0.2s' }}>
        <Header style={{ background: '#fff', padding: '0 24px', borderBottom: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 99 }}>
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
          />

          <Space>
            {org && (
              <Text type="secondary" style={{ fontSize: 13 }}>
                🏢 {org.orgName}
              </Text>
            )}
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <Space style={{ cursor: 'pointer' }}>
                <Avatar size={32} icon={<UserOutlined />} style={{ background: '#1677ff' }} />
                <Text style={{ fontSize: 14 }}>{user?.displayName}</Text>
              </Space>
            </Dropdown>
          </Space>
        </Header>

        <Content style={{ padding: 24, background: '#f5f7fa', minHeight: 'calc(100vh - 64px)' }}>
          {children}
        </Content>
      </Layout>
    </Layout>
  );
}
