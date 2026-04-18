'use client';
import { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, Button, Tag, List, Typography, Space, Alert, Spin, Progress } from 'antd';
import { RobotOutlined, WalletOutlined, FileTextOutlined, TagsOutlined, ArrowRightOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useRouter } from 'next/navigation';
import PortalLayout from '../../components/layout/PortalLayout';
import { apiGet, getUser, formatTokens } from '../../lib/api';

const { Title, Text, Paragraph } = Typography;

export default function DashboardPage() {
  const [user, setUser] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [policies, setPolicies] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const u = getUser();
    setUser(u);
    loadData();
  }, []);

  async function loadData() {
    try {
      const [walletRes, policyRes, logRes] = await Promise.allSettled([
        apiGet('/api/wallet/me'),
        apiGet('/api/policies/match'),
        apiGet('/api/workbench/logs?pageSize=5'),
      ]);
      if (walletRes.status === 'fulfilled') setWallet(walletRes.value.data);
      if (policyRes.status === 'fulfilled') setPolicies(policyRes.value.data || []);
      if (logRes.status === 'fulfilled') setLogs(logRes.value.data || []);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <PortalLayout><div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /></div></PortalLayout>;

  const org = user?.memberships?.[0];
  const available = Number(wallet?.availableTokens || 0);
  const tokenPct = Math.min(100, Math.round((available / 100000) * 100));

  return (
    <PortalLayout>
      <div style={{ maxWidth: 1200 }}>
        {/* 欢迎栏 */}
        <div style={{ marginBottom: 24, background: 'linear-gradient(135deg, #1677ff, #0958d9)', borderRadius: 12, padding: 24, color: '#fff' }}>
          <Title level={4} style={{ color: '#fff', margin: 0 }}>
            👋 欢迎回来，{user?.displayName}
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.8)' }}>
            {org ? `${org.orgName} · ${org.district?.name || ''} ${org.park?.name || ''}` : '请先完成企业入驻以获得完整功能'}
          </Text>
        </div>

        {!org && (
          <Alert
            message="您尚未完成入驻"
            description="入驻园区后可获得Token权益、政策匹配、工单服务等完整功能"
            type="info"
            showIcon
            action={<Button size="small" type="primary" onClick={() => router.push('/apply')}>立即入驻</Button>}
            style={{ marginBottom: 24 }}
          />
        )}

        {/* 核心指标卡片 */}
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={24} sm={12} lg={6}>
            <Card style={{ borderRadius: 12, cursor: 'pointer' }} onClick={() => router.push('/workbench')} hoverable>
              <Statistic
                title="可用 Token"
                value={formatTokens(available)}
                prefix={<WalletOutlined style={{ color: '#1677ff' }} />}
                valueStyle={{ color: '#1677ff' }}
              />
              <Progress percent={tokenPct} size="small" style={{ marginTop: 8 }} showInfo={false} />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card style={{ borderRadius: 12, cursor: 'pointer' }} onClick={() => router.push('/policies')} hoverable>
              <Statistic
                title="匹配政策"
                value={policies.length}
                suffix="个"
                prefix={<TagsOutlined style={{ color: '#52c41a' }} />}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card style={{ borderRadius: 12, cursor: 'pointer' }} onClick={() => router.push('/workbench')} hoverable>
              <Statistic
                title="AI调用次数"
                value={logs.length}
                suffix="次(近期)"
                prefix={<RobotOutlined style={{ color: '#fa8c16' }} />}
                valueStyle={{ color: '#fa8c16' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card style={{ borderRadius: 12, cursor: 'pointer' }} onClick={() => router.push('/services')} hoverable>
              <Statistic
                title="快捷入口"
                value={3}
                suffix="项服务"
                prefix={<FileTextOutlined style={{ color: '#722ed1' }} />}
                valueStyle={{ color: '#722ed1' }}
              />
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]}>
          {/* 政策推荐 */}
          <Col xs={24} lg={12}>
            <Card
              title={<Space><TagsOutlined /><span>为你推荐的政策</span></Space>}
              extra={<Button type="link" size="small" onClick={() => router.push('/policies')}>查看全部 <ArrowRightOutlined /></Button>}
              style={{ borderRadius: 12, height: '100%' }}
            >
              {policies.length === 0 ? (
                <Text type="secondary">暂无匹配政策，完成入驻后自动匹配</Text>
              ) : (
                <List
                  dataSource={policies.slice(0, 3)}
                  renderItem={p => (
                    <List.Item>
                      <List.Item.Meta
                        title={<Space>{p.name}<Tag color="blue">{p.district?.name}</Tag></Space>}
                        description={<Text ellipsis style={{ maxWidth: 300 }}>{p.summary}</Text>}
                      />
                      {p.benefitJson?.tokens && (
                        <Tag color="green">🎁 {formatTokens(p.benefitJson.tokens)} Token</Tag>
                      )}
                    </List.Item>
                  )}
                />
              )}
            </Card>
          </Col>

          {/* 最近AI调用 */}
          <Col xs={24} lg={12}>
            <Card
              title={<Space><ThunderboltOutlined /><span>最近AI调用记录</span></Space>}
              extra={<Button type="link" size="small" onClick={() => router.push('/workbench')}>去工作台 <ArrowRightOutlined /></Button>}
              style={{ borderRadius: 12, height: '100%' }}
            >
              {logs.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 20 }}>
                  <RobotOutlined style={{ fontSize: 40, color: '#d9d9d9' }} />
                  <Paragraph type="secondary" style={{ marginTop: 8 }}>暂无调用记录，前往工作台开始体验AI能力</Paragraph>
                  <Button type="primary" onClick={() => router.push('/workbench')}>进入AI工作台</Button>
                </div>
              ) : (
                <List
                  dataSource={logs}
                  renderItem={log => (
                    <List.Item>
                      <List.Item.Meta
                        title={
                          <Space>
                            <Tag color={log.invokeType === 'MODEL' ? 'blue' : 'purple'}>{log.invokeType}</Tag>
                            <Text strong>{log.targetKey}</Text>
                          </Space>
                        }
                        description={`消耗 ${log.totalTokens} Token · ${new Date(log.createdAt).toLocaleString()}`}
                      />
                      <Tag color={log.status === 'SUCCESS' ? 'success' : 'error'}>{log.status === 'SUCCESS' ? '成功' : '失败'}</Tag>
                    </List.Item>
                  )}
                />
              )}
            </Card>
          </Col>

          {/* 快捷入口 */}
          <Col xs={24}>
            <Card title="快捷入口" style={{ borderRadius: 12 }}>
              <Row gutter={[12, 12]}>
                {[
                  { icon: '🤖', title: 'AI工作台', desc: '调用模型与Skills', path: '/workbench', color: '#1677ff' },
                  { icon: '📋', title: '提交工单', desc: '法务财税技术咨询', path: '/services', color: '#52c41a' },
                  { icon: '📅', title: '预约资源', desc: '会议室、路演区预约', path: '/resources', color: '#fa8c16' },
                  { icon: '🎯', title: '入驻申请', desc: '加入园区获取权益', path: '/apply', color: '#722ed1' },
                  { icon: '📊', title: '政策中心', desc: '区级政策与扶持包', path: '/policies', color: '#13c2c2' },
                  { icon: '💰', title: '钱包余额', desc: 'Token权益管理', path: '/workbench', color: '#eb2f96' },
                ].map(item => (
                  <Col xs={12} sm={8} md={4} key={item.path + item.title}>
                    <Card
                      hoverable
                      style={{ borderRadius: 12, textAlign: 'center', cursor: 'pointer', border: `1px solid ${item.color}20` }}
                      bodyStyle={{ padding: 16 }}
                      onClick={() => router.push(item.path)}
                    >
                      <div style={{ fontSize: 28, marginBottom: 6 }}>{item.icon}</div>
                      <Text strong style={{ display: 'block', color: item.color }}>{item.title}</Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>{item.desc}</Text>
                    </Card>
                  </Col>
                ))}
              </Row>
            </Card>
          </Col>
        </Row>
      </div>
    </PortalLayout>
  );
}
