'use client';
import { useState, useEffect } from 'react';
import { Card, Table, Tag, Button, Space, Modal, Typography, Input, Alert, Select, Descriptions, List } from 'antd';
import { UserAddOutlined } from '@ant-design/icons';
import AdminLayout from '../../../components/layout/AdminLayout';
import { apiGet, apiPost } from '../../../lib/api';

const { Title, Text } = Typography;
const { TextArea } = Input;

const STATUS_MAP = {
  NEW: { label: '待受理', color: 'default' },
  ASSIGNED: { label: '已受理', color: 'processing' },
  PROCESSING: { label: '处理中', color: 'blue' },
  PENDING_INFO: { label: '待补充', color: 'warning' },
  CLOSED: { label: '已关闭', color: 'success' },
};
const PRIORITY_MAP = { HIGH: { label: '紧急', color: 'red' }, MEDIUM: { label: '普通', color: 'default' }, LOW: { label: '低', color: 'green' } };

export default function AdminTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [nextStatus, setNextStatus] = useState('');

  useEffect(() => { loadData(); }, [statusFilter]);

  async function loadData() {
    setLoading(true);
    try {
      const params = statusFilter ? `?status=${statusFilter}` : '';
      const res = await apiGet(`/api/admin/tickets${params}`);
      setTickets(res.data || []);
    } finally {
      setLoading(false);
    }
  }

  async function assignTicket() {
    if (!selected) return;
    setProcessing(true);
    setError('');
    try {
      await apiPost(`/api/admin/tickets/${selected.id}/assign`, { comment: comment || '已受理' });
      loadData();
      setSelected(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setProcessing(false);
    }
  }

  async function processTicket() {
    if (!selected || !nextStatus) return;
    setProcessing(true);
    setError('');
    try {
      await apiPost(`/api/admin/tickets/${selected.id}/process`, { status: nextStatus, comment });
      loadData();
      setSelected(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setProcessing(false);
    }
  }

  const columns = [
    { title: '工单号', dataIndex: 'ticketNo', key: 'no', width: 140 },
    { title: '标题', dataIndex: 'title', key: 'title', ellipsis: true },
    { title: '企业', dataIndex: ['organization', 'name'], key: 'org' },
    { title: '服务类型', dataIndex: ['serviceItem', 'name'], key: 'svc' },
    { title: '优先级', dataIndex: 'priority', key: 'pri', width: 80, render: v => <Tag color={PRIORITY_MAP[v]?.color}>{PRIORITY_MAP[v]?.label}</Tag> },
    { title: '状态', dataIndex: 'status', key: 'status', width: 100, render: s => <Tag color={STATUS_MAP[s]?.color}>{STATUS_MAP[s]?.label}</Tag> },
    { title: '处理人', dataIndex: ['assignee', 'displayName'], key: 'assignee', render: v => v || <Text type="secondary">未分配</Text> },
    { title: '提交时间', dataIndex: 'createdAt', key: 'date', width: 150, render: d => new Date(d).toLocaleString() },
    {
      title: '操作', key: 'action', width: 80, render: (_, r) => (
        <Button size="small" onClick={() => { setSelected(r); setError(''); setComment(''); setNextStatus(''); }}>处理</Button>
      ),
    },
  ];

  return (
    <AdminLayout>
      <Card style={{ borderRadius: 12 }}>
        <Space style={{ marginBottom: 16 }}>
          <Title level={4} style={{ margin: 0 }}>工单管理</Title>
          <Select
            placeholder="全部状态"
            allowClear
            value={statusFilter || undefined}
            onChange={v => setStatusFilter(v || '')}
            style={{ width: 140 }}
          >
            {Object.entries(STATUS_MAP).map(([k, v]) => <Select.Option key={k} value={k}>{v.label}</Select.Option>)}
          </Select>
        </Space>
        <Table columns={columns} dataSource={tickets} rowKey="id" loading={loading} pagination={{ pageSize: 15 }} scroll={{ x: 900 }} />
      </Card>

      <Modal
        title={`工单处理：${selected?.ticketNo}`}
        open={!!selected}
        onCancel={() => setSelected(null)}
        footer={null}
        width={600}
      >
        {selected && (
          <Space direction="vertical" style={{ width: '100%' }}>
            {error && <Alert message={error} type="error" showIcon />}

            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label="标题" span={2}>{selected.title}</Descriptions.Item>
              <Descriptions.Item label="企业">{selected.organization?.name}</Descriptions.Item>
              <Descriptions.Item label="提交人">{selected.submitter?.displayName}</Descriptions.Item>
              <Descriptions.Item label="服务类型">{selected.serviceItem?.name}</Descriptions.Item>
              <Descriptions.Item label="优先级"><Tag color={PRIORITY_MAP[selected.priority]?.color}>{PRIORITY_MAP[selected.priority]?.label}</Tag></Descriptions.Item>
              <Descriptions.Item label="当前状态"><Tag color={STATUS_MAP[selected.status]?.color}>{STATUS_MAP[selected.status]?.label}</Tag></Descriptions.Item>
              <Descriptions.Item label="处理人">{selected.assignee?.displayName || '未分配'}</Descriptions.Item>
              <Descriptions.Item label="详细描述" span={2}>{selected.content}</Descriptions.Item>
            </Descriptions>

            {selected.comments?.length > 0 && (
              <Card size="small" title="跟进记录" style={{ background: '#fafafa' }}>
                <List
                  size="small"
                  dataSource={selected.comments}
                  renderItem={c => (
                    <List.Item>
                      <Text style={{ fontSize: 12, color: '#999' }}>{new Date(c.createdAt).toLocaleString()}</Text>
                      <Text style={{ marginLeft: 8, fontSize: 13 }}>{c.content}</Text>
                    </List.Item>
                  )}
                />
              </Card>
            )}

            <TextArea
              rows={3}
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="处理备注（可选）..."
            />

            <Space wrap>
              {selected.status === 'NEW' && (
                <Button type="primary" icon={<UserAddOutlined />} loading={processing} onClick={assignTicket}>
                  受理并分派给我
                </Button>
              )}
              {['ASSIGNED', 'PENDING_INFO'].includes(selected.status) && (
                <Button type="primary" loading={processing} onClick={() => { setNextStatus('PROCESSING'); processTicket(); }}>
                  开始处理
                </Button>
              )}
              {selected.status === 'PROCESSING' && (
                <>
                  <Button loading={processing} onClick={() => { setNextStatus('PENDING_INFO'); processTicket(); }}>
                    需要补充信息
                  </Button>
                  <Button type="primary" loading={processing} onClick={() => { setNextStatus('CLOSED'); processTicket(); }}>
                    关闭工单
                  </Button>
                </>
              )}
              {selected.status !== 'CLOSED' && (
                <Button danger loading={processing} onClick={() => { setNextStatus('CLOSED'); processTicket(); }}>
                  强制关闭
                </Button>
              )}
            </Space>
          </Space>
        )}
      </Modal>
    </AdminLayout>
  );
}
