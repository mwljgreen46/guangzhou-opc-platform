'use client';
import { useState, useEffect } from 'react';
import { Card, Row, Col, Input, Select, Tag, Typography, Space, Drawer, Divider, Spin, Empty } from 'antd';
import { SearchOutlined, CheckCircleOutlined } from '@ant-design/icons';
import PortalLayout from '../../components/layout/PortalLayout';
import { apiGet, formatTokens } from '../../lib/api';

const { Title, Text, Paragraph } = Typography;

export default function PoliciesPage() {
  const [policies, setPolicies] = useState([]);
  const [matched, setMatched] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [districts, setDistricts] = useState([]);

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    try {
      const [allRes, matchRes, distRes] = await Promise.allSettled([
        apiGet('/api/policies'),
        apiGet('/api/policies/match'),
        apiGet('/api/policies/meta/districts'),
      ]);
      if (allRes.status === 'fulfilled') setPolicies(allRes.value.data || []);
      if (matchRes.status === 'fulfilled') setMatched(matchRes.value.data || []);
      if (distRes.status === 'fulfilled') setDistricts(distRes.value.data || []);
    } finally {
      setLoading(false);
    }
  }

  const matchedIds = new Set(matched.map(m => m.id));

  const filtered = policies.filter(p => {
    const matchSearch = !search || p.name.includes(search) || p.summary?.includes(search);
    const matchDistrict = !districtFilter || p.districtId === districtFilter;
    return matchSearch && matchDistrict;
  });

  if (loading) return <PortalLayout><div style={{ textAlign: 'center', padding: 60 }}><Spin /></div></PortalLayout>;

  return (
    <PortalLayout>
      <div style={{ maxWidth: 1100 }}>
        <Title level={4} style={{ marginBottom: 4 }}>政策中心</Title>
        <Text type="secondary" style={{ display: 'block', marginBottom: 20 }}>查看区级政策包、扶持权益与办理指引</Text>

        {matched.length > 0 && (
          <Card style={{ marginBottom: 20, borderRadius: 12, background: '#f0f9ff', border: '1px solid #91caff' }}>
            <Space align="start">
              <CheckCircleOutlined style={{ color: '#1677ff', fontSize: 20, marginTop: 2 }} />
              <div>
                <Text strong style={{ color: '#1677ff' }}>为你推荐 {matched.length} 个政策包</Text>
                <Paragraph type="secondary" style={{ margin: '4px 0 0' }}>根据您的入驻区域、行业标签和项目阶段自动匹配</Paragraph>
                <Space wrap style={{ marginTop: 8 }}>
                  {matched.map(p => <Tag key={p.id} color="blue" style={{ cursor: 'pointer' }} onClick={() => setSelected(p)}>{p.name}</Tag>)}
                </Space>
              </div>
            </Space>
          </Card>
        )}

        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col flex={1}>
            <Input prefix={<SearchOutlined />} placeholder="搜索政策名称..." value={search} onChange={e => setSearch(e.target.value)} />
          </Col>
          <Col>
            <Select placeholder="按区筛选" allowClear value={districtFilter || undefined} onChange={setDistrictFilter} style={{ width: 140 }}>
              {districts.map(d => <Select.Option key={d.id} value={d.id}>{d.name}</Select.Option>)}
            </Select>
          </Col>
        </Row>

        {filtered.length === 0 ? <Empty description="暂无政策数据" /> : (
          <Row gutter={[16, 16]}>
            {filtered.map(p => (
              <Col xs={24} sm={12} lg={8} key={p.id}>
                <Card
                  hoverable
                  style={{ borderRadius: 12, cursor: 'pointer', height: '100%', border: matchedIds.has(p.id) ? '2px solid #1677ff' : undefined }}
                  onClick={() => setSelected(p)}
                >
                  {matchedIds.has(p.id) && <Tag color="blue" style={{ marginBottom: 8 }}>✓ 为你推荐</Tag>}
                  <Title level={5} style={{ marginBottom: 6 }}>{p.name}</Title>
                  <Space style={{ marginBottom: 8 }}>
                    <Tag>{p.district?.name}</Tag>
                    {p.park && <Tag color="cyan">{p.park.name}</Tag>}
                  </Space>
                  <Paragraph ellipsis={{ rows: 2 }} type="secondary" style={{ fontSize: 13 }}>{p.summary}</Paragraph>
                  {p.benefitJson?.tokens && (
                    <Tag color="green" style={{ marginTop: 8 }}>🎁 {formatTokens(p.benefitJson.tokens)} Token</Tag>
                  )}
                  {p.validTo && (
                    <div style={{ marginTop: 8 }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>截止：{new Date(p.validTo).toLocaleDateString()}</Text>
                    </div>
                  )}
                </Card>
              </Col>
            ))}
          </Row>
        )}

        <Drawer
          title={selected?.name}
          open={!!selected}
          onClose={() => setSelected(null)}
          width={480}
        >
          {selected && (
            <Space direction="vertical" size={16} style={{ width: '100%' }}>
              <div>
                <Text type="secondary">适用区域</Text>
                <div style={{ marginTop: 4 }}>
                  <Tag>{selected.district?.name}</Tag>
                  {selected.park && <Tag color="cyan">{selected.park.name}</Tag>}
                </div>
              </div>
              <div>
                <Text type="secondary">政策摘要</Text>
                <Paragraph style={{ marginTop: 4 }}>{selected.summary}</Paragraph>
              </div>
              {selected.benefitJson && (
                <div>
                  <Text type="secondary">权益内容</Text>
                  <div style={{ marginTop: 8, padding: 16, background: '#f0f9ff', borderRadius: 8 }}>
                    {selected.benefitJson.tokens && (
                      <div style={{ marginBottom: 8 }}><Text>🎁 Token补贴：</Text><Tag color="blue">{formatTokens(selected.benefitJson.tokens)} Token</Tag></div>
                    )}
                    {selected.benefitJson.discount && (
                      <div style={{ marginBottom: 8 }}><Text>🏢 场地优惠：{selected.benefitJson.discount}</Text></div>
                    )}
                    {selected.benefitJson.services && (
                      <div style={{ marginBottom: 8 }}>
                        <Text>🛎 配套服务：</Text>
                        <Space wrap style={{ marginTop: 4 }}>
                          {selected.benefitJson.services.map(s => <Tag key={s}>{s}</Tag>)}
                        </Space>
                      </div>
                    )}
                    {selected.benefitJson.duration && (
                      <div><Text>⏱ 有效期：{selected.benefitJson.duration}</Text></div>
                    )}
                  </div>
                </div>
              )}
              {selected.tags?.length > 0 && (
                <div>
                  <Text type="secondary">适用标签</Text>
                  <div style={{ marginTop: 4 }}>
                    {selected.tags.map(t => <Tag key={t} style={{ marginRight: 4, marginBottom: 4 }}>{t}</Tag>)}
                  </div>
                </div>
              )}
              {selected.validFrom && (
                <div>
                  <Text type="secondary">有效期：</Text>
                  <Text>{new Date(selected.validFrom).toLocaleDateString()} ~ {selected.validTo ? new Date(selected.validTo).toLocaleDateString() : '长期有效'}</Text>
                </div>
              )}
            </Space>
          )}
        </Drawer>
      </div>
    </PortalLayout>
  );
}
