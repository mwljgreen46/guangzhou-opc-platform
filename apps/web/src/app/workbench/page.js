'use client';
import { useState, useEffect } from 'react';
import { Row, Col, Card, Button, Input, Select, Tabs, Tag, Typography, Space, Spin, Alert, Statistic, Empty, List, Modal, Form } from 'antd';
import { SendOutlined, RobotOutlined, ThunderboltOutlined, HistoryOutlined, SyncOutlined } from '@ant-design/icons';
import PortalLayout from '../../components/layout/PortalLayout';
import { apiGet, apiPost, formatTokens } from '../../lib/api';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export default function WorkbenchPage() {
  const [models, setModels] = useState([]);
  const [skills, setSkills] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [invoking, setInvoking] = useState(false);
  const [selectedModel, setSelectedModel] = useState('');
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState('model');

  // Skill 执行
  const [selectedSkill, setSelectedSkill] = useState('');
  const [skillInputs, setSkillInputs] = useState({});
  const [skillResult, setSkillResult] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [mRes, sRes, wRes, lRes] = await Promise.allSettled([
        apiGet('/api/workbench/models'),
        apiGet('/api/workbench/skills'),
        apiGet('/api/wallet/me'),
        apiGet('/api/workbench/logs?pageSize=10'),
      ]);
      if (mRes.status === 'fulfilled') { setModels(mRes.value.data || []); if (mRes.value.data?.[0]) setSelectedModel(mRes.value.data[0].key); }
      if (sRes.status === 'fulfilled') { setSkills(sRes.value.data || []); if (sRes.value.data?.[0]) setSelectedSkill(sRes.value.data[0].key); }
      if (wRes.status === 'fulfilled') setWallet(wRes.value.data);
      if (lRes.status === 'fulfilled') setLogs(lRes.value.data || []);
    } finally {
      setLoading(false);
    }
  }

  async function invokeModel() {
    if (!selectedModel || !prompt.trim()) return;
    setInvoking(true);
    setResult(null);
    try {
      const res = await apiPost(`/api/workbench/models/${selectedModel}/invoke`, { prompt });
      setResult(res.data);
      loadData();
    } catch (e) {
      setResult({ error: e.message, status: 'FAILED' });
    } finally {
      setInvoking(false);
    }
  }

  async function runSkill() {
    if (!selectedSkill) return;
    setInvoking(true);
    setSkillResult(null);
    try {
      const res = await apiPost(`/api/workbench/skills/${selectedSkill}/run`, { inputs: skillInputs });
      setSkillResult(res.data);
      loadData();
    } catch (e) {
      setSkillResult({ error: e.message, status: 'FAILED' });
    } finally {
      setInvoking(false);
    }
  }

  async function syncCatalog() {
    try {
      await apiPost('/api/workbench/sync', {});
      loadData();
    } catch {}
  }

  const currentSkill = skills.find(s => s.key === selectedSkill);

  if (loading) return <PortalLayout><div style={{ textAlign: 'center', padding: 60 }}><Spin /></div></PortalLayout>;

  return (
    <PortalLayout>
      <Row gutter={[16, 16]}>
        {/* 顶部钱包 */}
        <Col xs={24}>
          <Card style={{ borderRadius: 12, background: 'linear-gradient(135deg, #667eea, #764ba2)', border: 'none' }}>
            <Row gutter={16} align="middle">
              <Col flex={1}>
                <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13 }}>🪙 可用 Token</Text>
                <div style={{ color: '#fff', fontSize: 28, fontWeight: 700, marginTop: 4 }}>
                  {formatTokens(wallet?.availableTokens || 0)}
                </div>
              </Col>
              <Col>
                <Button ghost onClick={syncCatalog} icon={<SyncOutlined />} size="small">同步目录</Button>
              </Col>
            </Row>
          </Card>
        </Col>

        {/* 主工作区 */}
        <Col xs={24} lg={16}>
          <Card style={{ borderRadius: 12 }}>
            <Tabs
              activeKey={activeTab}
              onChange={setActiveTab}
              items={[
                {
                  key: 'model',
                  label: <Space><RobotOutlined />模型调用</Space>,
                  children: (
                    <div>
                      <Select
                        value={selectedModel}
                        onChange={setSelectedModel}
                        style={{ width: '100%', marginBottom: 16 }}
                        placeholder="选择模型"
                      >
                        {models.map(m => (
                          <Select.Option key={m.key} value={m.key}>
                            <Space>
                              <span>{m.name}</span>
                              {m.tags?.map(t => <Tag key={t} style={{ fontSize: 11 }}>{t}</Tag>)}
                            </Space>
                          </Select.Option>
                        ))}
                      </Select>

                      <TextArea
                        value={prompt}
                        onChange={e => setPrompt(e.target.value)}
                        placeholder="请输入问题，例如：帮我生成一份海珠区OPC入驻政策摘要"
                        rows={5}
                        style={{ marginBottom: 16 }}
                        maxLength={2000}
                        showCount
                      />

                      <Button
                        type="primary"
                        icon={<SendOutlined />}
                        loading={invoking}
                        onClick={invokeModel}
                        disabled={!selectedModel || !prompt.trim()}
                        style={{ borderRadius: 8 }}
                      >
                        {invoking ? '调用中...' : '发送'}
                      </Button>

                      {result && (
                        <div style={{ marginTop: 20 }}>
                          {result.status === 'FAILED' || result.error ? (
                            <Alert type="error" message={result.error} showIcon />
                          ) : (
                            <Card style={{ background: '#f6ffed', border: '1px solid #b7eb8f', borderRadius: 8 }}>
                              <Space style={{ marginBottom: 8 }}>
                                <Tag color="success">调用成功</Tag>
                                <Tag>输入 {result.usage?.inputTokens} Token</Tag>
                                <Tag>输出 {result.usage?.outputTokens} Token</Tag>
                                <Tag color="blue">共 {result.usage?.totalTokens} Token</Tag>
                              </Space>
                              <Paragraph style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{result.content}</Paragraph>
                            </Card>
                          )}
                        </div>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'skill',
                  label: <Space><ThunderboltOutlined />Skills执行</Space>,
                  children: (
                    <div>
                      <Select
                        value={selectedSkill}
                        onChange={v => { setSelectedSkill(v); setSkillInputs({}); }}
                        style={{ width: '100%', marginBottom: 16 }}
                        placeholder="选择Skill"
                      >
                        {skills.map(s => (
                          <Select.Option key={s.key} value={s.key}>
                            <div><Text strong>{s.name}</Text> <Text type="secondary" style={{ fontSize: 12 }}>- {s.description}</Text></div>
                          </Select.Option>
                        ))}
                      </Select>

                      {currentSkill?.inputFields?.map(field => (
                        <div key={field.name} style={{ marginBottom: 16 }}>
                          <Text strong style={{ display: 'block', marginBottom: 6 }}>
                            {field.label}{field.required && <span style={{ color: '#ff4d4f' }}> *</span>}
                          </Text>
                          {field.type === 'textarea' ? (
                            <TextArea
                              rows={4}
                              value={skillInputs[field.name] || ''}
                              onChange={e => setSkillInputs({ ...skillInputs, [field.name]: e.target.value })}
                              placeholder={`请输入${field.label}`}
                            />
                          ) : (
                            <Input
                              value={skillInputs[field.name] || ''}
                              onChange={e => setSkillInputs({ ...skillInputs, [field.name]: e.target.value })}
                              placeholder={`请输入${field.label}`}
                            />
                          )}
                        </div>
                      ))}

                      <Button
                        type="primary"
                        icon={<ThunderboltOutlined />}
                        loading={invoking}
                        onClick={runSkill}
                        disabled={!selectedSkill}
                        style={{ borderRadius: 8 }}
                      >
                        {invoking ? '执行中...' : '执行 Skill'}
                      </Button>

                      {skillResult && (
                        <div style={{ marginTop: 20 }}>
                          {skillResult.error ? (
                            <Alert type="error" message={skillResult.error} showIcon />
                          ) : (
                            <Card style={{ background: '#f0f9ff', border: '1px solid #91caff', borderRadius: 8 }}>
                              <Space style={{ marginBottom: 8 }}>
                                <Tag color="blue">Skill执行成功</Tag>
                                <Tag>共 {skillResult.usage?.totalTokens} Token</Tag>
                              </Space>
                              <pre style={{ whiteSpace: 'pre-wrap', fontSize: 13, margin: 0 }}>
                                {JSON.stringify(skillResult.result, null, 2)}
                              </pre>
                            </Card>
                          )}
                        </div>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          </Card>
        </Col>

        {/* 侧边：模型目录 + 调用日志 */}
        <Col xs={24} lg={8}>
          <Card title="模型目录" style={{ borderRadius: 12, marginBottom: 16 }}>
            <Space direction="vertical" style={{ width: '100%' }}>
              {models.map(m => (
                <Card key={m.key} size="small" style={{ borderRadius: 8, cursor: 'pointer', border: selectedModel === m.key ? '2px solid #1677ff' : undefined }}
                  onClick={() => { setSelectedModel(m.key); setActiveTab('model'); }}>
                  <Text strong>{m.name}</Text>
                  <div style={{ marginTop: 4 }}>
                    {m.tags?.map(t => <Tag key={t} style={{ fontSize: 11, marginRight: 2 }}>{t}</Tag>)}
                  </div>
                  <Text type="secondary" style={{ fontSize: 12 }}>{m.description}</Text>
                </Card>
              ))}
            </Space>
          </Card>

          <Card title={<Space><HistoryOutlined />调用日志</Space>} style={{ borderRadius: 12 }}>
            {logs.length === 0 ? <Empty description="暂无调用记录" /> : (
              <List
                size="small"
                dataSource={logs.slice(0, 8)}
                renderItem={log => (
                  <List.Item>
                    <div style={{ width: '100%' }}>
                      <Space>
                        <Tag size="small" color={log.invokeType === 'MODEL' ? 'blue' : 'purple'}>{log.invokeType}</Tag>
                        <Text style={{ fontSize: 12 }}>{log.targetKey}</Text>
                      </Space>
                      <div style={{ fontSize: 11, color: '#999', marginTop: 2 }}>
                        {log.totalTokens} Token · {new Date(log.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <Tag color={log.status === 'SUCCESS' ? 'success' : 'error'} style={{ fontSize: 11 }}>
                      {log.status === 'SUCCESS' ? '成功' : '失败'}
                    </Tag>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>
    </PortalLayout>
  );
}
