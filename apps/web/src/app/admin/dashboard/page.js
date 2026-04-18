'use client';
import { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, Select, Space, Typography, Table, Tag, Progress, Spin } from 'antd';
import { TeamOutlined, WalletOutlined, CustomerServiceOutlined, RobotOutlined, RiseOutlined } from '@ant-design/icons';
import AdminLayout from '../../../components/layout/AdminLayout';
import { apiGet, formatTokens } from '../../../lib/api';

const { Title, Text } = Typography;

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [districtFilter, setDistrictFilter] = useState('');
  const [districts, setDistricts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDistricts();
    loadData();
  }, [districtFilter]);

  async function loadDistricts() {
    try {
      const res = await apiGet('/api/policies/meta/districts');
      setDistricts(res.data || []);
    } catch {}
  }

  async function loadData() {
    setLoading(true);
    try {
      const params = districtFilter ? `?districtId=${districtFilter}` : '';
      const res = await apiGet(`/api/admin/dashboard/overview${params}`);
      setData(res.data);
    } catch {} finally {
      setLoading(false);
    }
  }

  if (loading || !data) return <AdminLayout><div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /></div></AdminLayout>;

  const ticketTotal = Object.values(data.tickets || {}).reduce((a, b) => a + b, 0);

  return (
    <AdminLayout>
      <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
        <Title level={4} style={{ margin: 0 }}>运营看板</Title>
        <Space>
          <Text type="secondary">视图筛选：</Text>
          <Select
            placeholder="全平台"
            allowClear
            value={districtFilter || undefined}
            onChange={v => setDistrictFilter(v || '')}
            style={{ width: 140 }}
          >
            {districts.map(d => <Select.Option key={d.id} value={d.id}>{d.name}</Select.Option>)}
          </Select>
        </Space>
      </Row>

      {/* 核心指标 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {[
          { title: '入驻企业', value: data.totalOrgs, icon: <TeamOutlined />, color: '#1677ff', suffix: '家' },
          { title: '活跃用户(7天)', value: data.activeUsers, icon: <RiseOutlined />, color: '#52c41a', suffix: '人' },
          { title: 'Token消耗', value: formatTokens(data.tokenConsumed), icon: <WalletOutlined />, color: '#fa8c16', suffix: '' },
          { title: '模型调用', value: data.totalInvocations, icon: <RobotOutlined />, color: '#722ed1', suffix: '次' },
          { title: '待审核申请', value: data.pendingApplications, icon: <CustomerServiceOutlined />, color: '#13c2c2', suffix: '个' },
          { title: '处理中工单', value: data.totalOpenTickets, icon: <CustomerServiceOutlined />, color: '#eb2f96', suffix: '个' },
        ].map((item, i) => (
          <Col xs={12} lg={4} key={i}>
            <Card style={{ borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: 28, color: item.color, marginBottom: 8 }}>{item.icon}</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: item.color }}>{item.value}{item.suffix}</div>
              <Text type="secondary" style={{ fontSize: 13 }}>{item.title}</Text>
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[16, 16]}>
        {/* 工单状态分布 */}
        <Col xs={24} lg={12}>
          <Card title="工单状态分布" style={{ borderRadius: 12 }}>
            <Space direction="vertical" style={{ width: '100%' }}>
              {[
                { key: 'NEW', label: '待受理', color: '#d9d9d9' },
                { key: 'ASSIGNED', label: '已受理', color: '#1677ff' },
                { key: 'PROCESSING', label: '处理中', color: '#fa8c16' },
                { key: 'PENDING_INFO', label: '待补充', color: '#fadb14' },
                { key: 'CLOSED', label: '已关闭', color: '#52c41a' },
              ].map(({ key, label, color }) => {
                const count = data.tickets?.[key] || 0;
                const pct = ticketTotal > 0 ? Math.round((count / ticketTotal) * 100) : 0;
                return (
                  <div key={key}>
                    <Row justify="space-between">
                      <Text>{label}</Text>
                      <Text type="secondary">{count} 个 ({pct}%)</Text>
                    </Row>
                    <Progress percent={pct} strokeColor={color} showInfo={false} size="small" />
                  </div>
                );
              })}
            </Space>
          </Card>
        </Col>

        {/* 调用成功率 */}
        <Col xs={24} lg={12}>
          <Card title="AI调用统计" style={{ borderRadius: 12 }}>
            <Space direction="vertical" style={{ width: '100%' }} size={16}>
              <Row gutter={16}>
                <Col span={12}>
                  <Statistic title="总调用次数" value={data.totalInvocations} valueStyle={{ color: '#1677ff' }} />
                </Col>
                <Col span={12}>
                  <Statistic title="成功率" value={data.successRate} suffix="%" valueStyle={{ color: '#52c41a' }} />
                </Col>
              </Row>
              <div>
                <Text type="secondary">成功率</Text>
                <Progress percent={data.successRate} strokeColor="#52c41a" style={{ marginTop: 4 }} />
              </div>
              <Row gutter={16}>
                <Col span={12}>
                  <Statistic title="活动报名" value={data.activitySignups} suffix="人次" />
                </Col>
                <Col span={12}>
                  <Statistic title="已通过申请" value={data.approvedApplications} suffix="个" />
                </Col>
              </Row>
            </Space>
          </Card>
        </Col>
      </Row>
    </AdminLayout>
  );
}
