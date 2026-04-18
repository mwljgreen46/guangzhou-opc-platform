'use client';
import { useState, useEffect } from 'react';
import { Card, Table, Tag, Button, Space, Modal, Typography, Input, Alert, Select, Form, DatePicker, Row, Col } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import AdminLayout from '../../../components/layout/AdminLayout';
import { apiGet, apiPost, apiPut } from '../../../lib/api';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { TextArea } = Input;

export default function AdminPoliciesPage() {
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [districts, setDistricts] = useState([]);
  const [parks, setParks] = useState([]);

  useEffect(() => { loadData(); loadMeta(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const res = await apiGet('/api/policies?pageSize=50');
      setPolicies(res.data || []);
    } finally { setLoading(false); }
  }

  async function loadMeta() {
    try {
      const [dRes, pRes] = await Promise.all([apiGet('/api/policies/meta/districts'), apiGet('/api/policies/meta/parks')]);
      setDistricts(dRes.data || []);
      setParks(pRes.data || []);
    } catch {}
  }

  async function submitPolicy(values) {
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...values,
        validFrom: values.validRange?.[0]?.toISOString(),
        validTo: values.validRange?.[1]?.toISOString(),
        benefitJson: values.tokens ? { tokens: values.tokens, duration: values.duration, services: [], ...(editTarget?.benefitJson || {}) } : undefined,
      };
      delete payload.validRange;
      delete payload.tokens;
      delete payload.duration;

      if (editTarget) {
        await apiPut(`/api/admin/policies/${editTarget.id}`, payload);
      } else {
        await apiPost('/api/admin/policies', payload);
      }
      setShowForm(false);
      form.resetFields();
      setEditTarget(null);
      loadData();
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  function openEdit(policy) {
    setEditTarget(policy);
    form.setFieldsValue({
      districtId: policy.districtId,
      parkId: policy.parkId,
      name: policy.name,
      summary: policy.summary,
      tokens: policy.benefitJson?.tokens,
      duration: policy.benefitJson?.duration,
      tags: policy.tags,
      status: policy.status,
      validRange: policy.validFrom ? [dayjs(policy.validFrom), dayjs(policy.validTo)] : undefined,
    });
    setShowForm(true);
    setError('');
  }

  const columns = [
    { title: '政策包名称', dataIndex: 'name', key: 'name', render: (v, r) => <Space direction="vertical" size={0}><Text strong>{v}</Text><Text type="secondary" style={{ fontSize: 12 }}>{r.summary?.slice(0, 40)}...</Text></Space> },
    { title: '区域', key: 'dist', render: (_, r) => <Space><Tag>{r.district?.name}</Tag>{r.park && <Tag color="cyan">{r.park?.name}</Tag>}</Space> },
    { title: 'Token权益', key: 'tokens', render: (_, r) => r.benefitJson?.tokens ? <Tag color="green">{Number(r.benefitJson.tokens).toLocaleString()}</Tag> : '-' },
    { title: '状态', dataIndex: 'status', key: 'status', render: s => <Tag color={s === 'ACTIVE' ? 'success' : s === 'DRAFT' ? 'default' : 'error'}>{s === 'ACTIVE' ? '生效中' : s === 'DRAFT' ? '草稿' : '已过期'}</Tag> },
    { title: '有效期', key: 'valid', render: (_, r) => r.validTo ? `${new Date(r.validTo).toLocaleDateString()}` : '长期' },
    { title: '操作', key: 'action', render: (_, r) => <Button size="small" onClick={() => openEdit(r)}>编辑</Button> },
  ];

  return (
    <AdminLayout>
      <Card style={{ borderRadius: 12 }}>
        <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
          <Title level={4} style={{ margin: 0 }}>政策包配置</Title>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setShowForm(true); setEditTarget(null); form.resetFields(); setError(''); }}>
            新建政策包
          </Button>
        </Row>
        <Table columns={columns} dataSource={policies} rowKey="id" loading={loading} pagination={{ pageSize: 15 }} />
      </Card>

      <Modal
        title={editTarget ? '编辑政策包' : '新建政策包'}
        open={showForm}
        onCancel={() => { setShowForm(false); setError(''); }}
        footer={null}
        width={560}
      >
        {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 16 }} />}
        <Form form={form} layout="vertical" onFinish={submitPolicy}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="districtId" label="所属区" rules={[{ required: true }]}>
                <Select placeholder="选择区">
                  {districts.map(d => <Select.Option key={d.id} value={d.id}>{d.name}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="parkId" label="所属园区（可选）">
                <Select placeholder="选择园区" allowClear>
                  {parks.map(p => <Select.Option key={p.id} value={p.id}>{p.name}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="name" label="政策包名称" rules={[{ required: true }]}>
            <Input placeholder="例：海珠入驻扶持包" />
          </Form.Item>
          <Form.Item name="summary" label="政策摘要">
            <TextArea rows={3} />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="tokens" label="Token权益数量">
                <Input type="number" placeholder="例：100000" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="duration" label="有效期说明">
                <Input placeholder="例：12个月" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="tags" label="适用标签">
            <Select mode="tags" placeholder="输入标签回车确认" />
          </Form.Item>
          <Form.Item name="validRange" label="有效日期范围">
            <DatePicker.RangePicker style={{ width: '100%' }} />
          </Form.Item>
          {editTarget && (
            <Form.Item name="status" label="状态">
              <Select>
                <Select.Option value="ACTIVE">生效中</Select.Option>
                <Select.Option value="DRAFT">草稿</Select.Option>
                <Select.Option value="EXPIRED">已过期</Select.Option>
              </Select>
            </Form.Item>
          )}
          <Space>
            <Button type="primary" htmlType="submit" loading={submitting}>保存</Button>
            <Button onClick={() => setShowForm(false)}>取消</Button>
          </Space>
        </Form>
      </Modal>
    </AdminLayout>
  );
}
