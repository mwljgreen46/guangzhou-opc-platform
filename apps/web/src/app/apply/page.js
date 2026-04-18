'use client';
import { useState, useEffect } from 'react';
import { Card, Form, Input, Select, Button, Steps, Alert, Tag, Typography, Space, Row, Col, Result } from 'antd';
import { CheckCircleOutlined, SendOutlined } from '@ant-design/icons';
import PortalLayout from '../../components/layout/PortalLayout';
import { apiGet, apiPost, getUser } from '../../lib/api';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const NEED_TAGS = ['政策支持', '算力/Token', '法务服务', '财税服务', '技术支持', '场地资源', '融资对接', '市场推广'];
const STAGES = ['种子期', '初创期', '成长期', '成熟期'];
const INDUSTRIES = ['AI应用', '创意设计', '管理咨询', '电商运营', '内容创作', '数字营销', '教育科技', '健康科技', '金融科技', '其他'];

export default function ApplyPage() {
  const [form] = Form.useForm();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [districts, setDistricts] = useState([]);
  const [parks, setParks] = useState([]);
  const [myApplications, setMyApplications] = useState([]);
  const [user, setUser] = useState(null);

  useEffect(() => {
    setUser(getUser());
    loadMeta();
    loadMyApps();
  }, []);

  async function loadMeta() {
    try {
      const [dRes, pRes] = await Promise.all([
        apiGet('/api/policies/meta/districts'),
        apiGet('/api/policies/meta/parks'),
      ]);
      setDistricts(dRes.data || []);
      setParks(pRes.data || []);
    } catch {}
  }

  async function loadMyApps() {
    try {
      const res = await apiGet('/api/applications/me');
      setMyApplications(res.data || []);
    } catch {}
  }

  async function onSubmit(values) {
    setLoading(true);
    setError('');
    try {
      await apiPost('/api/applications', values);
      setSuccess(true);
      loadMyApps();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const STATUS_MAP = {
    SUBMITTED: { label: '待审核', color: 'processing' },
    APPROVED: { label: '已通过', color: 'success' },
    REJECTED: { label: '已驳回', color: 'error' },
    DRAFT: { label: '草稿', color: 'default' },
  };

  const activeApp = myApplications[0];

  if (success || activeApp?.status === 'APPROVED') {
    return (
      <PortalLayout>
        <Card style={{ borderRadius: 12 }}>
          <Result
            status="success"
            title="🎉 入驻申请已提交"
            subTitle="园区管理员将在1-3个工作日内审核您的申请，审核通过后自动开通AI工作台与权益"
            extra={[
              <Button type="primary" key="workbench" onClick={() => window.location.href = '/workbench'}>前往AI工作台</Button>,
              <Button key="policies" onClick={() => window.location.href = '/policies'}>查看政策中心</Button>,
            ]}
          />
        </Card>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout>
      <Row gutter={[24, 24]}>
        <Col xs={24} lg={16}>
          <Card style={{ borderRadius: 12 }}>
            <Title level={4}>企业入驻申请</Title>
            <Text type="secondary" style={{ display: 'block', marginBottom: 24 }}>
              完成入驻后，系统将自动匹配区级政策包并发放初始Token权益
            </Text>

            {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 16 }} />}

            <Form form={form} layout="vertical" onFinish={onSubmit}>
              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item name="organizationName" label="企业/工作室名称" rules={[{ required: true, message: '请输入名称' }]}>
                    <Input placeholder="例：灵犀工作室" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="creditCode" label="统一社会信用代码">
                    <Input placeholder="91440101XXXXXXXXXX（可选）" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="districtId" label="目标入驻区" rules={[{ required: true, message: '请选择区' }]}>
                    <Select placeholder="选择区" onChange={() => form.setFieldValue('parkId', undefined)}>
                      {districts.map(d => <Select.Option key={d.id} value={d.id}>{d.name}</Select.Option>)}
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="parkId" label="目标园区">
                    <Select placeholder="选择园区（可选）" allowClear>
                      {parks
                        .filter(p => !form.getFieldValue('districtId') || p.districtId === form.getFieldValue('districtId'))
                        .map(p => <Select.Option key={p.id} value={p.id}>{p.name}</Select.Option>)
                      }
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="industryTag" label="行业方向">
                    <Select placeholder="选择行业">
                      {INDUSTRIES.map(i => <Select.Option key={i} value={i}>{i}</Select.Option>)}
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="stage" label="项目阶段">
                    <Select placeholder="选择阶段">
                      {STAGES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24}>
                  <Form.Item name="projectDesc" label="项目简介" rules={[{ required: true, message: '请填写项目简介' }]}>
                    <TextArea rows={4} placeholder="请简要介绍您的项目方向、主要产品/服务、商业模式..." maxLength={500} showCount />
                  </Form.Item>
                </Col>
                <Col xs={24}>
                  <Form.Item name="needTags" label="希望获得的支持">
                    <Select mode="multiple" placeholder="可多选">
                      {NEED_TAGS.map(t => <Select.Option key={t} value={t}>{t}</Select.Option>)}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>

              <Button type="primary" htmlType="submit" loading={loading} icon={<SendOutlined />} size="large" style={{ borderRadius: 8 }}>
                提交入驻申请
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card title="我的申请记录" style={{ borderRadius: 12, marginBottom: 16 }}>
            {myApplications.length === 0 ? (
              <Text type="secondary">暂无申请记录</Text>
            ) : (
              <Space direction="vertical" style={{ width: '100%' }}>
                {myApplications.map(app => (
                  <Card key={app.id} size="small" style={{ borderRadius: 8, background: '#fafafa' }}>
                    <Space direction="vertical" size={4}>
                      <Text strong>{app.organizationName}</Text>
                      <Space>
                        <Tag color={STATUS_MAP[app.status]?.color}>{STATUS_MAP[app.status]?.label}</Tag>
                        <Text type="secondary" style={{ fontSize: 12 }}>{new Date(app.createdAt).toLocaleDateString()}</Text>
                      </Space>
                      {app.reviewComment && (
                        <Text type="secondary" style={{ fontSize: 12 }}>💬 {app.reviewComment}</Text>
                      )}
                    </Space>
                  </Card>
                ))}
              </Space>
            )}
          </Card>

          <Card title="入驻权益说明" style={{ borderRadius: 12 }}>
            <Space direction="vertical" size={8}>
              {[
                '🎁 自动匹配区级政策包，发放初始Token权益',
                '🤖 解锁AI工作台，调用GPT-4o、DeepSeek等模型',
                '📋 获得法务、财税、技术专窗服务资格',
                '📅 可预约会议室、路演区等园区资源',
                '🎪 参与政策宣讲、训练营等园区活动',
              ].map((item, i) => (
                <Text key={i} style={{ fontSize: 13 }}>{item}</Text>
              ))}
            </Space>
          </Card>
        </Col>
      </Row>
    </PortalLayout>
  );
}
