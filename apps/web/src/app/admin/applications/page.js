'use client';
import { useState, useEffect } from 'react';
import { Card, Table, Tag, Button, Space, Modal, Typography, Input, Alert, Spin, Row, Col, Select, Descriptions } from 'antd';
import { CheckOutlined, CloseOutlined, EyeOutlined } from '@ant-design/icons';
import AdminLayout from '../../../components/layout/AdminLayout';
import { apiGet, apiPost } from '../../../lib/api';

const { Title, Text } = Typography;
const { TextArea } = Input;

const STATUS_MAP = {
  SUBMITTED: { label: '待审核', color: 'processing' },
  APPROVED: { label: '已通过', color: 'success' },
  REJECTED: { label: '已驳回', color: 'error' },
};

export default function AdminApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [rejectComment, setRejectComment] = useState('');
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => { loadData(); }, [statusFilter]);

  async function loadData() {
    setLoading(true);
    try {
      const params = statusFilter ? `?status=${statusFilter}` : '';
      const res = await apiGet(`/api/admin/applications${params}`);
      setApplications(res.data || []);
    } finally {
      setLoading(false);
    }
  }

  async function approve(id) {
    setApproving(true);
    setError('');
    try {
      const res = await apiPost(`/api/admin/applications/${id}/approve`, { comment: '审批通过' });
      Modal.success({
        title: '审批通过',
        content: `✅ 已自动开通工作台并发放 ${res.data?.grantedTokens?.toLocaleString()} Token 权益（${res.data?.matchedPolicy || '无匹配政策'}）`,
      });
      setSelected(null);
      loadData();
    } catch (e) {
      setError(e.message);
    } finally {
      setApproving(false);
    }
  }

  async function reject(id) {
    if (!rejectComment.trim()) { setError('请填写驳回原因'); return; }
    setRejecting(true);
    try {
      await apiPost(`/api/admin/applications/${id}/reject`, { comment: rejectComment });
      setSelected(null);
      setRejectComment('');
      loadData();
    } catch (e) {
      setError(e.message);
    } finally {
      setRejecting(false);
    }
  }

  const columns = [
    { title: '企业名称', dataIndex: 'organizationName', key: 'name', render: (v, r) => (
      <Space direction="vertical" size={0}>
        <Text strong>{v}</Text>
        <Text type="secondary" style={{ fontSize: 12 }}>{r.applicant?.displayName} · {r.applicant?.mobile}</Text>
      </Space>
    )},
    { title: '目标区域', key: 'dist', render: (_, r) => <Space><Tag>{r.district?.name}</Tag>{r.park && <Tag color="cyan">{r.park?.name}</Tag>}</Space> },
    { title: '状态', dataIndex: 'status', key: 'status', render: s => <Tag color={STATUS_MAP[s]?.color}>{STATUS_MAP[s]?.label}</Tag> },
    { title: '提交时间', dataIndex: 'submittedAt', key: 'date', render: d => new Date(d).toLocaleString() },
    {
      title: '操作', key: 'action', render: (_, r) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => { setSelected(r); setError(''); }}>查看</Button>
          {r.status === 'SUBMITTED' && (
            <>
              <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => { setSelected(r); setError(''); }}>审批</Button>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <AdminLayout>
      <Card style={{ borderRadius: 12 }}>
        <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
          <Title level={4} style={{ margin: 0 }}>入驻申请审核</Title>
          <Select
            placeholder="全部状态"
            allowClear
            value={statusFilter || undefined}
            onChange={v => setStatusFilter(v || '')}
            style={{ width: 140 }}
          >
            <Select.Option value="SUBMITTED">待审核</Select.Option>
            <Select.Option value="APPROVED">已通过</Select.Option>
            <Select.Option value="REJECTED">已驳回</Select.Option>
          </Select>
        </Row>
        <Table
          columns={columns}
          dataSource={applications}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 15 }}
        />
      </Card>

      <Modal
        title="申请审核详情"
        open={!!selected}
        onCancel={() => { setSelected(null); setError(''); setRejectComment(''); }}
        footer={null}
        width={600}
      >
        {selected && (
          <Space direction="vertical" style={{ width: '100%' }}>
            {error && <Alert message={error} type="error" showIcon />}

            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label="企业名称" span={2}>{selected.organizationName}</Descriptions.Item>
              <Descriptions.Item label="申请人">{selected.applicant?.displayName}</Descriptions.Item>
              <Descriptions.Item label="手机号">{selected.applicant?.mobile}</Descriptions.Item>
              <Descriptions.Item label="目标区">{selected.district?.name}</Descriptions.Item>
              <Descriptions.Item label="目标园区">{selected.park?.name || '未指定'}</Descriptions.Item>
              <Descriptions.Item label="状态"><Tag color={STATUS_MAP[selected.status]?.color}>{STATUS_MAP[selected.status]?.label}</Tag></Descriptions.Item>
              <Descriptions.Item label="提交时间">{new Date(selected.submittedAt).toLocaleString()}</Descriptions.Item>
              {selected.projectDesc && <Descriptions.Item label="项目简介" span={2}>{selected.projectDesc}</Descriptions.Item>}
              {selected.needTags?.length > 0 && (
                <Descriptions.Item label="诉求标签" span={2}>
                  {selected.needTags.map(t => <Tag key={t}>{t}</Tag>)}
                </Descriptions.Item>
              )}
              {selected.reviewComment && <Descriptions.Item label="审核意见" span={2}>{selected.reviewComment}</Descriptions.Item>}
            </Descriptions>

            {selected.status === 'SUBMITTED' && (
              <>
                <div>
                  <Text strong>驳回原因（驳回时必填）：</Text>
                  <TextArea
                    rows={3}
                    value={rejectComment}
                    onChange={e => setRejectComment(e.target.value)}
                    placeholder="请说明驳回原因..."
                    style={{ marginTop: 8 }}
                  />
                </div>
                <Row gutter={8}>
                  <Col span={12}>
                    <Button type="primary" block icon={<CheckOutlined />} loading={approving} onClick={() => approve(selected.id)}>
                      审批通过
                    </Button>
                  </Col>
                  <Col span={12}>
                    <Button danger block icon={<CloseOutlined />} loading={rejecting} onClick={() => reject(selected.id)}>
                      驳回申请
                    </Button>
                  </Col>
                </Row>
              </>
            )}
          </Space>
        )}
      </Modal>
    </AdminLayout>
  );
}
