'use client';
import { useState, useEffect } from 'react';
import { Card, Table, Tag, Button, Space, Modal, Typography, Input, Alert, Select, Form, Row, Col, InputNumber, DatePicker } from 'antd';
import { PlusOutlined, WalletOutlined } from '@ant-design/icons';
import AdminLayout from '../../../components/layout/AdminLayout';
import { apiGet, apiPost, formatTokens } from '../../../lib/api';

const { Title, Text } = Typography;

export default function AdminWalletPage() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showGrant, setShowGrant] = useState(false);
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [orgs, setOrgs] = useState([]);

  useEffect(() => {
    loadData();
    loadOrgs();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const res = await apiGet('/api/admin/wallet/accounts');
      setAccounts(res.data || []);
    } finally {
      setLoading(false);
    }
  }

  async function loadOrgs() {
    try {
      const res = await apiGet('/api/admin/organizations?status=ACTIVE');
      setOrgs(res.data || []);
    } catch {}
  }

  async function grantTokens(values) {
    setSubmitting(true);
    setError('');
    try {
      const res = await apiPost('/api/admin/wallet/grants', {
        ...values,
        expiresAt: values.expiresAt?.toISOString(),
      });
      Modal.success({ title: '发放成功', content: res.data?.message });
      setShowGrant(false);
      form.resetFields();
      loadData();
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  const columns = [
    { title: '企业', dataIndex: ['org', 'name'], key: 'org', render: (v, r) => <Text strong>{v || r.ownerId}</Text> },
    {
      title: '可用余额',
      dataIndex: 'availableTokens',
      key: 'at',
      render: v => <Text style={{ color: '#1677ff', fontWeight: 600 }}>{formatTokens(v)} Token</Text>,
    },
    { title: '冻结余额', dataIndex: 'frozenTokens', key: 'ft', render: v => <Text type="secondary">{formatTokens(v)}</Text> },
    { title: '更新时间', dataIndex: 'updatedAt', key: 'ut', render: v => new Date(v).toLocaleString() },
    {
      title: '操作', key: 'action', render: (_, r) => (
        <Button size="small" type="primary" icon={<WalletOutlined />} onClick={() => { form.setFieldValue('organizationId', r.ownerId); setShowGrant(true); setError(''); }}>
          发放 Token
        </Button>
      ),
    },
  ];

  return (
    <AdminLayout>
      <Card style={{ borderRadius: 12 }}>
        <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
          <Title level={4} style={{ margin: 0 }}>Token权益发放</Title>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setShowGrant(true); setError(''); }}>
            手动发放 Token
          </Button>
        </Row>
        <Table columns={columns} dataSource={accounts} rowKey="id" loading={loading} pagination={{ pageSize: 15 }} />
      </Card>

      <Modal title="发放 Token 权益" open={showGrant} onCancel={() => { setShowGrant(false); setError(''); }} footer={null} width={480}>
        {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 16 }} />}
        <Form form={form} layout="vertical" onFinish={grantTokens}>
          <Form.Item name="organizationId" label="目标企业" rules={[{ required: true, message: '请选择企业' }]}>
            <Select placeholder="选择企业" showSearch optionFilterProp="children">
              {orgs.map(o => <Select.Option key={o.id} value={o.id}>{o.name}</Select.Option>)}
            </Select>
          </Form.Item>
          <Form.Item name="amount" label="发放数量（Token）" rules={[{ required: true, message: '请填写数量' }]}>
            <InputNumber min={1} style={{ width: '100%' }} placeholder="例如：50000" />
          </Form.Item>
          <Form.Item name="expiresAt" label="有效期（可选）">
            <DatePicker style={{ width: '100%' }} placeholder="不填则永久有效" />
          </Form.Item>
          <Form.Item name="remark" label="发放备注">
            <Input placeholder="例如：季度补充权益、活动奖励..." />
          </Form.Item>
          <Space>
            <Button type="primary" htmlType="submit" loading={submitting} icon={<WalletOutlined />}>确认发放</Button>
            <Button onClick={() => setShowGrant(false)}>取消</Button>
          </Space>
        </Form>
      </Modal>
    </AdminLayout>
  );
}
