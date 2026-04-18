'use client';
import { useState, useEffect } from 'react';
import { Card, Row, Col, Button, Form, Input, Select, Tag, List, Typography, Space, Modal, Alert, Tabs, Divider, Spin, Empty } from 'antd';
import { PlusOutlined, SendOutlined, CustomerServiceOutlined, ClockCircleOutlined } from '@ant-design/icons';
import PortalLayout from '../../components/layout/PortalLayout';
import { apiGet, apiPost } from '../../lib/api';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const STATUS_MAP = {
  NEW: { label: '待受理', color: 'default' },
  ASSIGNED: { label: '已受理', color: 'processing' },
  PROCESSING: { label: '处理中', color: 'blue' },
  PENDING_INFO: { label: '待补充', color: 'warning' },
  CLOSED: { label: '已关闭', color: 'success' },
};
const PRIORITY_MAP = { HIGH: { label: '紧急', color: 'red' }, MEDIUM: { label: '普通', color: 'default' }, LOW: { label: '低', color: 'green' } };

export default function ServicesPage() {
  const [tickets, setTickets] = useState([]);
  const [serviceItems, setServiceItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [form] = Form.useForm();
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [comment, setComment] = useState('');
  const [commenting, setCommenting] = useState(false);
  const [rating, setRating] = useState(null);

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    try {
      const [tRes, sRes] = await Promise.allSettled([
        apiGet('/api/tickets'),
        apiGet('/api/tickets/service-items'),
      ]);
      if (tRes.status === 'fulfilled') setTickets(tRes.value.data || []);
      if (sRes.status === 'fulfilled') setServiceItems(sRes.value.data || []);
    } finally {
      setLoading(false);
    }
  }

  async function submitTicket(values) {
    setSubmitting(true);
    setError('');
    try {
      await apiPost('/api/tickets', values);
      setShowForm(false);
      form.resetFields();
      loadData();
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function addComment() {
    if (!comment.trim() || !selectedTicket) return;
    setCommenting(true);
    try {
      await apiPost(`/api/tickets/${selectedTicket.id}/comment`, { content: comment });
      setComment('');
      loadData();
      const updated = await apiGet(`/api/tickets`);
      const t = (updated.data || []).find(x => x.id === selectedTicket.id);
      if (t) setSelectedTicket(t);
    } finally {
      setCommenting(false);
    }
  }

  async function rateTicket() {
    if (!rating || !selectedTicket) return;
    try {
      await apiPost(`/api/tickets/${selectedTicket.id}/rate`, { rating });
      loadData();
      setSelectedTicket(null);
    } catch {}
  }

  if (loading) return <PortalLayout><div style={{ textAlign: 'center', padding: 60 }}><Spin /></div></PortalLayout>;

  return (
    <PortalLayout>
      <Row gutter={[16, 16]}>
        <Col xs={24}>
          <Card style={{ borderRadius: 12 }}>
            <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
              <Title level={4} style={{ margin: 0 }}>服务大厅</Title>
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setShowForm(true)}>提交工单</Button>
            </Row>

            {/* 服务目录 */}
            <Row gutter={[12, 12]} style={{ marginBottom: 20 }}>
              {serviceItems.map(item => (
                <Col xs={24} sm={8} key={item.id}>
                  <Card size="small" style={{ borderRadius: 8, background: '#fafafa' }} hoverable onClick={() => { form.setFieldValue('serviceItemId', item.id); setShowForm(true); }}>
                    <Text strong>{item.name}</Text>
                    <div><Tag style={{ marginTop: 4 }}>{item.category}</Tag></div>
                    <Text type="secondary" style={{ fontSize: 12 }}>{item.description}</Text>
                    {item.sla && <div style={{ marginTop: 4 }}><Text style={{ fontSize: 11, color: '#1677ff' }}>⏱ SLA: {item.sla}</Text></div>}
                  </Card>
                </Col>
              ))}
            </Row>

            <Divider style={{ margin: '8px 0 16px' }}>我的工单</Divider>

            {tickets.length === 0 ? <Empty description="暂无工单" /> : (
              <List
                dataSource={tickets}
                renderItem={t => (
                  <List.Item actions={[<Button size="small" onClick={() => setSelectedTicket(t)}>查看详情</Button>]}>
                    <List.Item.Meta
                      title={
                        <Space>
                          <Text strong>{t.title}</Text>
                          <Tag color={PRIORITY_MAP[t.priority]?.color}>{PRIORITY_MAP[t.priority]?.label}</Tag>
                          <Tag color={STATUS_MAP[t.status]?.color}>{STATUS_MAP[t.status]?.label}</Tag>
                        </Space>
                      }
                      description={
                        <Space>
                          <Text type="secondary" style={{ fontSize: 12 }}>{t.ticketNo}</Text>
                          <Text type="secondary" style={{ fontSize: 12 }}>· {t.serviceItem?.name}</Text>
                          {t.assignee && <Text type="secondary" style={{ fontSize: 12 }}>· 处理人: {t.assignee.displayName}</Text>}
                          <Text type="secondary" style={{ fontSize: 12 }}>· {new Date(t.createdAt).toLocaleDateString()}</Text>
                        </Space>
                      }
                    />
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>

      {/* 提交工单弹窗 */}
      <Modal title="提交服务工单" open={showForm} onCancel={() => { setShowForm(false); setError(''); }} footer={null} width={560}>
        {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 16 }} />}
        <Form form={form} layout="vertical" onFinish={submitTicket}>
          <Form.Item name="serviceItemId" label="服务类型" rules={[{ required: true, message: '请选择服务类型' }]}>
            <Select placeholder="选择服务类型">
              {serviceItems.map(item => <Select.Option key={item.id} value={item.id}>{item.name}（{item.category}）</Select.Option>)}
            </Select>
          </Form.Item>
          <Form.Item name="title" label="工单标题" rules={[{ required: true, message: '请输入标题' }]}>
            <Input placeholder="简要描述您的问题..." />
          </Form.Item>
          <Form.Item name="content" label="详细描述" rules={[{ required: true, message: '请详细描述问题' }]}>
            <TextArea rows={4} placeholder="请详细描述您的需求或问题..." />
          </Form.Item>
          <Form.Item name="priority" label="优先级" initialValue="MEDIUM">
            <Select>
              <Select.Option value="LOW">低</Select.Option>
              <Select.Option value="MEDIUM">普通</Select.Option>
              <Select.Option value="HIGH">紧急</Select.Option>
            </Select>
          </Form.Item>
          <Space>
            <Button type="primary" htmlType="submit" loading={submitting} icon={<SendOutlined />}>提交工单</Button>
            <Button onClick={() => setShowForm(false)}>取消</Button>
          </Space>
        </Form>
      </Modal>

      {/* 工单详情弹窗 */}
      <Modal
        title={`工单详情：${selectedTicket?.ticketNo}`}
        open={!!selectedTicket}
        onCancel={() => setSelectedTicket(null)}
        footer={null}
        width={560}
      >
        {selectedTicket && (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Space wrap>
              <Tag color={STATUS_MAP[selectedTicket.status]?.color}>{STATUS_MAP[selectedTicket.status]?.label}</Tag>
              <Tag color={PRIORITY_MAP[selectedTicket.priority]?.color}>{PRIORITY_MAP[selectedTicket.priority]?.label}</Tag>
              <Tag>{selectedTicket.serviceItem?.name}</Tag>
              {selectedTicket.assignee && <Text type="secondary">处理人: {selectedTicket.assignee.displayName}</Text>}
            </Space>
            <Card size="small" style={{ background: '#fafafa', borderRadius: 8 }}>
              <Text>{selectedTicket.content}</Text>
            </Card>
            {selectedTicket.comments?.map(c => (
              <Card key={c.id} size="small" style={{ borderRadius: 8 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>{new Date(c.createdAt).toLocaleString()}</Text>
                <div>{c.content}</div>
              </Card>
            ))}
            {selectedTicket.status !== 'CLOSED' && (
              <>
                <TextArea rows={3} value={comment} onChange={e => setComment(e.target.value)} placeholder="补充信息或跟进..." />
                <Button loading={commenting} onClick={addComment} disabled={!comment.trim()}>提交补充</Button>
              </>
            )}
            {selectedTicket.status === 'CLOSED' && !selectedTicket.rating && (
              <div>
                <Text>请为本次服务评分：</Text>
                <Select placeholder="选择评分" onChange={setRating} style={{ width: 120, margin: '0 8px' }}>
                  {[5, 4, 3, 2, 1].map(n => <Select.Option key={n} value={n}>{'⭐'.repeat(n)}</Select.Option>)}
                </Select>
                <Button type="primary" size="small" onClick={rateTicket} disabled={!rating}>提交评价</Button>
              </div>
            )}
          </Space>
        )}
      </Modal>
    </PortalLayout>
  );
}
