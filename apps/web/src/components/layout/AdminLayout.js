'use client';
import { useState, useEffect } from 'react';
import { Layout, Menu, Avatar, Dropdown, Space, Typography, Button, Tag } from 'antd';
import {
  DashboardOutlined, FileSearchOutlined, TagsOutlined, WalletOutlined,
  CarryOutOutlined, LogoutOutlined, UserOutlined, BankOutlined,
  MenuFoldOutlined, MenuUnfoldOutlined
} from '@ant-design/icons';
import { useRouter, usePathname } from 'next/navigation';
import { getUser, removeToken } from '../../lib/api';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

const ADMIN_NAV = [
  { key: '/admin/dashboard', icon: <DashboardOutlined />, label: '运营看板' },
  { key: '/admin/applications', icon: <FileSearchOutlined />, label: '申请审核' },
  { key: '/admin/policies', icon: <TagsOutlined />, label: '政策配置' },
  { key: '/admin/wallet', icon: <WalletOutlined />, label: '权益发放' },
  { key: '/admin/tickets', icon: <CarryOutOutlined />, label: '工单管理' },
];

const ROLE_LABELS = {
  PLATFORM_ADMIN: { label: '平台管理员', color: 'red' },
  DISTRICT_ADMIN: { label: '区运营', color: 'orange' },
  PARK_ADMIN: { label: '园区管理员', color: 'blue' },
  SERVICE_STAFF: { label: '服务专员', color: 'purple' },
};

export default function AdminLayout({ children }) {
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

  const topRole = user?.roles?.[0];
  const roleInfo = ROLE_LABELS[topRole] || { label: topRole, color: 'default' };

  const userMenu = [
    { key: 'portal', label: '切换用户端', icon: <UserOutlined />, onClick: () => router.push('/dashboard') },
    { type: 'divider' },
    { key: 'logout', label: '退出登录', icon: <LogoutOutlined />, danger: true, onClick: logout },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        trigger={null}
        width={200}
        style={{ background: '#001529', position: 'fixed', height: '100vh', zIndex: 100 }}
      >
        <div style={{ padding: '16px', borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 32, height: 32, background: '#1677ff', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <BankOutlined style={{ color: '#fff', fontSize: 16 }} />
          </div>
          {!collapsed && <Text style={{ color: '#fff', fontSize: 14, fontWeight: 600 }}>OPC运营后台</Text>}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[pathname]}
          items={ADMIN_NAV}
          style={{ border: 'none', marginTop: 8 }}
          onClick={({ key }) => router.push(key)}
        />
      </Sider>

      <Layout style={{ marginLeft: collapsed ? 80 : 200, transition: 'margin-left 0.2s' }}>
        <Header style={{ background: '#fff', padding: '0 24px', borderBottom: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 99 }}>
          <Button type="text" icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />} onClick={() => setCollapsed(!collapsed)} />
          <Space>
            <Tag color={roleInfo.color}>{roleInfo.label}</Tag>
            <Dropdown menu={{ items: userMenu }} placement="bottomRight">
              <Space style={{ cursor: 'pointer' }}>
                <Avatar size={32} icon={<UserOutlined />} style={{ background: '#722ed1' }} />
                <Text style={{ fontSize: 14 }}>{user?.displayName}</Text>
              </Space>
            </Dropdown>
          </Space>
        </Header>
        <Content style={{ padding: 24, background: '#f0f2f5', minHeight: 'calc(100vh - 64px)' }}>
          {children}
        </Content>
      </Layout>
    </Layout>
  );
}
